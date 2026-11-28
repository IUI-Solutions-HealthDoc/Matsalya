"""Blog drafts (spec §9.2): a draft post is edited in place. A live post keeps its live values
while edits wait in pending_changes; publishing applies them, so Save Draft never takes a live
post off the website."""

import uuid
from typing import Any

from fastapi import HTTPException, status
from fastapi.encoders import jsonable_encoder
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.blog_post import BlogPost
from app.models.media import Media
from app.schemas.blog_post import BlogPostAdmin
from app.schemas.media import MediaRead

CONTENT_FIELDS = (
    "title",
    "slug",
    "excerpt",
    "content",
    "cover_media_id",
    "category",
    "author_name",
    "meta_title",
    "meta_description",
)
# /blog/preview/[id] is the admin preview page and /blog/admin the admin list (spec §9.4)
RESERVED_SLUGS = {"admin", "preview"}


def clean(changes: dict[str, Any]) -> dict[str, Any]:
    """Trims text the way posts are stored: slugs and categories lower case, blanks as None."""
    cleaned = dict(changes)
    for field in ("title", "excerpt", "author_name", "meta_title", "meta_description"):
        if isinstance(cleaned.get(field), str):
            cleaned[field] = cleaned[field].strip() or None
    for field in ("slug", "category"):
        if isinstance(cleaned.get(field), str):
            cleaned[field] = cleaned[field].strip().lower()
    return cleaned


def draft_values(post: BlogPost) -> dict[str, Any]:
    """The post as the admin is editing it: live values plus any waiting edits."""
    values = {field: getattr(post, field) for field in CONTENT_FIELDS}
    values.update(post.pending_changes or {})
    if isinstance(values["cover_media_id"], str):  # stored as text in the JSON
        values["cover_media_id"] = uuid.UUID(values["cover_media_id"])
    return values


def wait_for_publish(post: BlogPost, changes: dict[str, Any]) -> None:
    """Keeps edits to a live post aside until it is published."""
    if changes:
        post.pending_changes = {**(post.pending_changes or {}), **jsonable_encoder(changes)}


async def to_admin(db: AsyncSession, post: BlogPost) -> BlogPostAdmin:
    values = draft_values(post)
    media = post.cover_media
    if values["cover_media_id"] != post.cover_media_id:  # a new cover is waiting
        media = await db.get(Media, values["cover_media_id"]) if values["cover_media_id"] else None
    data = BlogPostAdmin.model_validate(post).model_dump()
    data.update(
        values,
        cover_media=MediaRead.model_validate(media) if media else None,
        has_pending_changes=bool(post.pending_changes),
    )
    return BlogPostAdmin(**data)


def check_not_reserved(slug: str) -> None:
    if slug in RESERVED_SLUGS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"The address '{slug}' is reserved. Please choose another one.",
        )


async def check_slug_free(db: AsyncSession, slug: str, post_id: uuid.UUID) -> None:
    check_not_reserved(slug)
    taken = await db.execute(
        select(BlogPost.id).where(
            BlogPost.slug == slug, BlogPost.id != post_id, BlogPost.deleted_at.is_(None)
        )
    )
    if taken.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Slug '{slug}' is already in use by another article.",
        )


async def check_cover(db: AsyncSession, media_id: uuid.UUID | None) -> None:
    if media_id:
        found = await db.execute(select(Media).where(Media.id == media_id))
        if not found.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Cover media not found"
            )
