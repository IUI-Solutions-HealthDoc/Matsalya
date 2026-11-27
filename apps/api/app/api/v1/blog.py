import re
import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy import desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.models.base import utc_now
from app.models.blog_post import BlogPost
from app.models.media import Media
from app.schemas.blog_post import BlogPostCreate, BlogPostRead, BlogPostUpdate
from app.schemas.common import DataEnvelope, PaginatedDataEnvelope, PaginationMeta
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
    response_model=PaginatedDataEnvelope[BlogPostRead],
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
    posts = list(result.scalars().all())

    return PaginatedDataEnvelope(
        data=posts,
        meta=PaginationMeta(page=page, page_size=page_size, total=total),
    )


@router.get(
    "/admin/{post_id}",
    response_model=DataEnvelope[BlogPostRead],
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
    return DataEnvelope(data=post)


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
    response_model=DataEnvelope[BlogPostRead],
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

    return DataEnvelope(data=post_with_media)


@router.patch(
    "/{post_id}",
    response_model=DataEnvelope[BlogPostRead],
    dependencies=ADMIN,
    summary="Update blog article (Admin)",
    description="Update blog article fields with optimistic concurrency locking.",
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

    old_slug = post.slug
    old_status = post.status

    # Optimistic locking check
    if post_update.lock_version is not None and post_update.lock_version != post.lock_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This article was modified by another session. Please refresh and try again.",
        )

    # Handle slug update with uniqueness check
    if post_update.slug is not None:
        new_slug = post_update.slug.strip().lower()
        if new_slug != post.slug:
            existing = await db.execute(
                select(BlogPost).where(
                    BlogPost.slug == new_slug,
                    BlogPost.id != post.id,
                    BlogPost.deleted_at.is_(None),
                )
            )
            if existing.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Slug '{new_slug}' is already in use by another article.",
                )
            # Record redirect if this article was or will be published
            target_status = post_update.status.lower() if post_update.status else post.status
            if old_status == "published" or target_status == "published":
                await publishing.record_slug_redirect(db, "blog", old_slug, new_slug)
            post.slug = new_slug

    if post_update.title is not None:
        post.title = post_update.title.strip()
    if post_update.excerpt is not None:
        post.excerpt = post_update.excerpt.strip() if post_update.excerpt else None
    if post_update.content is not None:
        post.content = post_update.content
    if post_update.cover_media_id is not None:
        if post_update.cover_media_id:
            media_res = await db.execute(
                select(Media).where(Media.id == post_update.cover_media_id)
            )
            if not media_res.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Cover media not found",
                )
        post.cover_media_id = post_update.cover_media_id
    if post_update.category is not None:
        post.category = post_update.category.strip().lower()
    if post_update.author_name is not None:
        post.author_name = post_update.author_name.strip() if post_update.author_name else None
    if post_update.meta_title is not None:
        post.meta_title = post_update.meta_title.strip() if post_update.meta_title else None
    if post_update.meta_description is not None:
        post.meta_description = (
            post_update.meta_description.strip() if post_update.meta_description else None
        )

    # Status & publishing transition
    if post_update.status is not None:
        new_status = post_update.status.lower()
        if new_status == "published" and post.status != "published":
            post.published_at = utc_now()
        post.status = new_status

    if post_update.pending_changes is not None:
        post.pending_changes = post_update.pending_changes

    post.lock_version += 1
    post.updated_at = utc_now()

    await db.commit()
    await db.refresh(post)

    # Revalidate if the article is published now, or was published before this change
    if old_status == "published" or post.status == "published":
        revalidation.schedule(
            background_tasks,
            revalidation.blog_tags(post.slug, old_slug=old_slug if old_slug != post.slug else None),
        )

    # Re-fetch with cover_media loaded
    stmt = (
        select(BlogPost).options(selectinload(BlogPost.cover_media)).where(BlogPost.id == post.id)
    )
    result = await db.execute(stmt)
    post_with_media = result.scalar_one()

    return DataEnvelope(data=post_with_media)


@router.post(
    "/{post_id}/publish",
    response_model=DataEnvelope[BlogPostRead],
    dependencies=ADMIN,
    summary="Publish blog article (Admin)",
    description="Transition an article from draft to published status.",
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

    now = utc_now()
    post.status = "published"
    if not post.published_at:
        post.published_at = now
    post.pending_changes = None
    post.lock_version += 1
    post.updated_at = now

    await db.commit()
    await db.refresh(post)

    revalidation.schedule(background_tasks, revalidation.blog_tags(post.slug))

    # Re-fetch with cover_media loaded
    stmt = (
        select(BlogPost).options(selectinload(BlogPost.cover_media)).where(BlogPost.id == post.id)
    )
    result = await db.execute(stmt)
    post_with_media = result.scalar_one()

    return DataEnvelope(data=post_with_media)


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
    await db.commit()
    await db.refresh(post)

    if old_status == "published":
        revalidation.schedule(background_tasks, revalidation.blog_tags(post.slug))

    return DataEnvelope(data=post)
