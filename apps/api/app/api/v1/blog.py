import re
import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy import desc, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.models.base import utc_now
from app.models.blog_post import BlogPost
from app.models.media import Media
from app.schemas.blog_post import BlogPostAdmin, BlogPostCreate, BlogPostRead, BlogPostUpdate
from app.schemas.common import DataEnvelope, PaginatedDataEnvelope, PaginationMeta
from app.services import blog as drafts
from app.services import publishing, revalidation

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]
ADMIN = [Depends(require_permission(permissions.CONTENT))]


def slugify(text: str) -> str:
    """Generate a URL-friendly slug from title."""
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    return text.strip("-")


@router.get(
    "",
    response_model=PaginatedDataEnvelope[BlogPostRead],
    summary="List published blog articles (Public)",
    description="Retrieve paginated list of published blog articles with optional category and search filtering.",
)
async def list_blog_posts(
    db: DB,
    page: int = Query(default=1, ge=1, description="Page number"),
    page_size: int = Query(default=10, ge=1, le=100, description="Items per page"),
    category: str | None = Query(default=None, description="Filter by category slug"),
    q: str | None = Query(default=None, description="Search query across title and excerpt"),
):
    query = select(BlogPost).where(
        BlogPost.status == "published",
        BlogPost.deleted_at.is_(None),
    )

    # Category filtering
    if category and category.strip():
        query = query.where(BlogPost.category == category.strip().lower())

    # Search query
    if q and q.strip():
        term = f"%{q.strip().lower()}%"
        query = query.where(
            or_(
                func.lower(BlogPost.title).ilike(term),
                func.lower(BlogPost.excerpt).ilike(term),
            )
        )

    # Count total matching records
    count_stmt = select(func.count()).select_from(query.subquery())
    total_res = await db.execute(count_stmt)
    total = total_res.scalar() or 0

    # Paginate and order (published articles ordered by publication date, newest first)
    offset = (page - 1) * page_size
    query = (
        query.options(selectinload(BlogPost.cover_media))
        .order_by(
            BlogPost.published_at.desc().nullslast(),
            desc(BlogPost.created_at),
        )
        .offset(offset)
        .limit(page_size)
    )

    result = await db.execute(query)
    posts = list(result.scalars().all())

    return PaginatedDataEnvelope(
        data=posts,
        meta=PaginationMeta(page=page, page_size=page_size, total=total),
    )


# /admin routes must stay above /{slug}, or "admin" would be read as an article slug
@router.get(
    "/admin",
    response_model=PaginatedDataEnvelope[BlogPostAdmin],
    dependencies=ADMIN,
    summary="List all blog articles, drafts included (Admin)",
    description="Retrieve paginated list of all blog articles with optional category, search, and status filtering for admin management.",
)
async def list_admin_blog_posts(
    db: DB,
    page: int = Query(default=1, ge=1, description="Page number"),
    page_size: int = Query(default=10, ge=1, le=100, description="Items per page"),
    category: str | None = Query(default=None, description="Filter by category slug"),
    status_filter: str | None = Query(
        default="all",
        alias="status",
        description="Filter by status (default: 'all'; 'draft', 'published')",
    ),
    q: str | None = Query(default=None, description="Search query across title and excerpt"),
):
    query = select(BlogPost).where(BlogPost.deleted_at.is_(None))

    if status_filter and status_filter.lower() != "all":
        query = query.where(BlogPost.status == status_filter.lower())

    if category and category.strip():
        query = query.where(BlogPost.category == category.strip().lower())

    if q and q.strip():
        term = f"%{q.strip().lower()}%"
        query = query.where(
            or_(
                func.lower(BlogPost.title).ilike(term),
                func.lower(BlogPost.excerpt).ilike(term),
            )
        )

    count_stmt = select(func.count()).select_from(query.subquery())
    total_res = await db.execute(count_stmt)
    total = total_res.scalar() or 0

    offset = (page - 1) * page_size
    query = (
        query.options(selectinload(BlogPost.cover_media))
        .order_by(
            BlogPost.published_at.desc().nullslast(),
            desc(BlogPost.created_at),
        )
        .offset(offset)
        .limit(page_size)
    )

    result = await db.execute(query)
    posts = [await drafts.to_admin(db, post) for post in result.scalars().all()]

    return PaginatedDataEnvelope(
        data=posts,
        meta=PaginationMeta(page=page, page_size=page_size, total=total),
    )


@router.get(
    "/admin/{post_id}",
    response_model=DataEnvelope[BlogPostAdmin],
    dependencies=ADMIN,
    summary="Get blog article by ID (Admin)",
    description="Retrieve any blog article (draft or published) by ID for editing or preview.",
)
async def get_admin_blog_post(
    post_id: uuid.UUID,
    db: DB,
):
    stmt = (
        select(BlogPost)
        .options(selectinload(BlogPost.cover_media))
        .where(BlogPost.id == post_id, BlogPost.deleted_at.is_(None))
    )
    result = await db.execute(stmt)
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Blog article not found",
        )
    return DataEnvelope(data=await drafts.to_admin(db, post))


@router.get(
    "/{slug}",
    response_model=DataEnvelope[BlogPostRead],
    summary="Get blog article by slug (Public)",
    description="Retrieve a single published blog article by its unique URL slug. Drafts return 404.",
)
async def get_blog_post_by_slug(
    slug: str,
    db: DB,
):
    stmt = (
        select(BlogPost)
        .options(selectinload(BlogPost.cover_media))
        .where(
            BlogPost.slug == slug.strip().lower(),
            BlogPost.status == "published",
            BlogPost.deleted_at.is_(None),
        )
    )

    result = await db.execute(stmt)
    post = result.scalar_one_or_none()

    if not post:
        # Check if slug was renamed to another slug (ARCHITECTURE.md 9.2)
        redirect_slug = await publishing.get_slug_redirect(db, "blog", slug.strip().lower())
        if redirect_slug:
            return RedirectResponse(
                url=f"/api/v1/blog/{redirect_slug}",
                status_code=status.HTTP_307_TEMPORARY_REDIRECT,
            )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Blog article with slug '{slug}' not found",
        )

    return DataEnvelope(data=post)


@router.post(
    "",
    response_model=DataEnvelope[BlogPostAdmin],
    status_code=status.HTTP_201_CREATED,
    dependencies=ADMIN,
    summary="Create blog article (Admin)",
    description="Create a new blog article in draft or published state.",
)
async def create_blog_post(
    post_in: BlogPostCreate,
    db: DB,
    background_tasks: BackgroundTasks,
):
    # 1. Resolve slug
    slug = (
        post_in.slug.strip().lower()
        if post_in.slug and post_in.slug.strip()
        else slugify(post_in.title)
    )
    if not slug:
        slug = f"article-{uuid.uuid4().hex[:8]}"
    drafts.check_not_reserved(slug)

    # Check slug uniqueness among active posts
    existing = await db.execute(
        select(BlogPost).where(BlogPost.slug == slug, BlogPost.deleted_at.is_(None))
    )
    if existing.scalar_one_or_none():
        slug = f"{slug}-{uuid.uuid4().hex[:6]}"

    # 2. Check cover media if provided
    if post_in.cover_media_id:
        media_res = await db.execute(select(Media).where(Media.id == post_in.cover_media_id))
        if not media_res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Cover media with ID '{post_in.cover_media_id}' not found",
            )

    now = utc_now()
    published_at = now if post_in.status == "published" else None

    post = BlogPost(
        id=uuid.uuid4(),
        slug=slug,
        title=post_in.title.strip(),
        excerpt=post_in.excerpt.strip() if post_in.excerpt else None,
        content=post_in.content,
        cover_media_id=post_in.cover_media_id,
        category=post_in.category.strip().lower() if post_in.category else "ivf_basics",
        author_name=post_in.author_name.strip() if post_in.author_name else None,
        meta_title=post_in.meta_title.strip() if post_in.meta_title else None,
        meta_description=post_in.meta_description.strip() if post_in.meta_description else None,
        status=post_in.status.lower() if post_in.status else "draft",
        published_at=published_at,
        lock_version=1,
        created_at=now,
        updated_at=now,
    )

    db.add(post)
    await db.commit()
    await db.refresh(post)

    if post.status == "published":
        revalidation.schedule(background_tasks, revalidation.blog_tags(post.slug))

    # Re-fetch with cover_media loaded
    stmt = (
        select(BlogPost).options(selectinload(BlogPost.cover_media)).where(BlogPost.id == post.id)
    )
    result = await db.execute(stmt)
    post_with_media = result.scalar_one()

    return DataEnvelope(data=await drafts.to_admin(db, post_with_media))


@router.patch(
    "/{post_id}",
    response_model=DataEnvelope[BlogPostAdmin],
    dependencies=ADMIN,
    summary="Update blog article (Admin)",
    description=(
        "Saves edits with optimistic locking. status 'published' publishes them; otherwise a live"
        " post keeps its live version and the edits wait until it is published."
    ),
)
async def update_blog_post(
    post_id: uuid.UUID,
    post_update: BlogPostUpdate,
    db: DB,
    background_tasks: BackgroundTasks,
):
    stmt = (
        select(BlogPost)
        .options(selectinload(BlogPost.cover_media))
        .where(BlogPost.id == post_id, BlogPost.deleted_at.is_(None))
    )
    result = await db.execute(stmt)
    post = result.scalar_one_or_none()

    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Blog article not found",
        )

    # Optimistic locking check
    if post_update.lock_version is not None and post_update.lock_version != post.lock_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This article was modified by another session. Please refresh and try again.",
        )

    changes = drafts.clean(
        post_update.model_dump(exclude_unset=True, include=set(drafts.CONTENT_FIELDS))
    )
    if changes.get("slug") is not None and changes["slug"] != drafts.draft_values(post)["slug"]:
        await drafts.check_slug_free(db, changes["slug"], post.id)
    if "cover_media_id" in changes:
        await drafts.check_cover(db, changes["cover_media_id"])

    live_slug = post.slug if post.status == "published" else None
    publish_now = (post_update.status or "").lower() == "published"
    if live_slug and not publish_now:
        # Save Draft on a live post: the live page stays as it is until the edits are published
        drafts.wait_for_publish(post, changes)
    else:
        _apply(post, {**drafts.draft_values(post), **changes})
        if publish_now:
            await _go_live(db, post, live_slug, background_tasks)

    post.lock_version += 1
    post.updated_at = utc_now()
    await _commit(db)

    # Re-fetch with cover_media loaded
    stmt = (
        select(BlogPost).options(selectinload(BlogPost.cover_media)).where(BlogPost.id == post.id)
    )
    result = await db.execute(stmt)
    return DataEnvelope(data=await drafts.to_admin(db, result.scalar_one()))


REQUIRED_FIELDS = ("title", "slug", "category")


def _apply(post: BlogPost, values: dict) -> None:
    """Writes the values onto the post itself: what the public site shows once it is live."""
    for field, value in values.items():
        if value is not None or field not in REQUIRED_FIELDS:
            setattr(post, field, value)
    post.pending_changes = None


async def _go_live(
    db: AsyncSession, post: BlogPost, live_slug: str | None, background_tasks: BackgroundTasks
) -> None:
    """Marks the post published and refreshes its public pages. A live post that was renamed
    keeps its old address working (spec §9.2). Call after _apply."""
    renamed = live_slug if live_slug and live_slug != post.slug else None
    if renamed:
        await publishing.record_slug_redirect(db, "blog", renamed, post.slug)
    post.status = "published"
    post.published_at = post.published_at or utc_now()
    revalidation.schedule(background_tasks, revalidation.blog_tags(post.slug, old_slug=renamed))


async def _commit(db: AsyncSession) -> None:
    try:
        await db.commit()
    except IntegrityError:
        # Another save took the same slug between our check and this commit
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That address is already used by another article.",
        ) from None


@router.post(
    "/{post_id}/publish",
    response_model=DataEnvelope[BlogPostAdmin],
    dependencies=ADMIN,
    summary="Publish blog article (Admin)",
    description="Publishes a draft, or a live article's waiting edits.",
)
async def publish_blog_post(
    post_id: uuid.UUID,
    db: DB,
    background_tasks: BackgroundTasks,
):
    stmt = (
        select(BlogPost)
        .options(selectinload(BlogPost.cover_media))
        .where(BlogPost.id == post_id, BlogPost.deleted_at.is_(None))
    )
    result = await db.execute(stmt)
    post = result.scalar_one_or_none()

    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Blog article not found",
        )

    values = drafts.draft_values(post)
    if values["slug"] != post.slug:  # a waiting rename: the address may have been taken since
        await drafts.check_slug_free(db, values["slug"], post.id)
    await drafts.check_cover(db, values["cover_media_id"])  # the image may have been deleted since

    live_slug = post.slug if post.status == "published" else None
    _apply(post, values)
    await _go_live(db, post, live_slug, background_tasks)
    post.lock_version += 1
    post.updated_at = utc_now()
    await _commit(db)

    # Re-fetch with cover_media loaded
    stmt = (
        select(BlogPost).options(selectinload(BlogPost.cover_media)).where(BlogPost.id == post.id)
    )
    result = await db.execute(stmt)
    return DataEnvelope(data=await drafts.to_admin(db, result.scalar_one()))


@router.delete(
    "/{post_id}",
    response_model=DataEnvelope[BlogPostRead],
    dependencies=ADMIN,
    summary="Soft-delete blog article (Admin)",
    description="Soft-delete a blog article by setting deleted_at timestamp.",
)
async def delete_blog_post(
    post_id: uuid.UUID,
    db: DB,
    background_tasks: BackgroundTasks,
):
    stmt = select(BlogPost).where(BlogPost.id == post_id, BlogPost.deleted_at.is_(None))
    result = await db.execute(stmt)
    post = result.scalar_one_or_none()

    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Blog article not found",
        )

    old_status = post.status
    post.deleted_at = utc_now()
    post.pending_changes = None
    await db.commit()
    await db.refresh(post)

    if old_status == "published":
        revalidation.schedule(background_tasks, revalidation.blog_tags(post.slug))

    return DataEnvelope(data=post)
