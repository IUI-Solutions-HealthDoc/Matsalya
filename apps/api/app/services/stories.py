"""Admin story management: drafts, edits to live stories, publish and delete (spec §7.1).

A draft story is edited in place. A published story keeps its live values while edits wait
in pending_changes; publishing merges them. The consent fields are internal records, so
they always save directly.
"""

import re
import uuid
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import utc_now
from app.models.media import Media
from app.models.success_story import SuccessStory
from app.models.treatment import Treatment
from app.schemas.media import MediaRead
from app.schemas.success_story import (
    CONTENT_FIELDS,
    StoryAdmin,
    StoryAdminListItem,
    StoryCreate,
    StoryUpdate,
)
from app.services.publishing import record_slug_redirect
from app.services.rich_text import has_text

STORY_REDIRECTS = "story"  # SlugRedirect.entity_type for renamed stories
# /success-stories/preview/[id] is the admin preview page (spec §9.4)
RESERVED_SLUGS = {"admin", "preview"}


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def draft_values(story: SuccessStory) -> dict[str, Any]:
    """The story's public fields as the admin is editing them: live values plus pending edits."""
    values = {field: getattr(story, field) for field in CONTENT_FIELDS}
    if story.pending_changes:
        # Parse back from JSON so ids and nested values have their proper types
        pending = StoryUpdate.model_validate({"lock_version": 0, **story.pending_changes})
        values.update(pending.model_dump(exclude_unset=True, exclude={"lock_version"}))
    return values


def to_list_item(story: SuccessStory) -> StoryAdminListItem:
    values = draft_values(story)
    return StoryAdminListItem(
        id=story.id,
        slug=values["slug"],
        title=values["title"],
        patient_names=values["patient_names"],
        status=story.status,
        has_pending_changes=bool(story.pending_changes),
        is_featured=values["is_featured"],
        consent_obtained=story.consent_obtained,
        updated_at=story.updated_at,
    )


async def to_admin(db: AsyncSession, story: SuccessStory) -> StoryAdmin:
    values = draft_values(story)
    media = None
    if values["featured_media_id"]:
        media = await db.get(Media, values["featured_media_id"])
    return StoryAdmin(
        **to_list_item(story).model_dump(),
        content=values["content"],
        treatment_id=values["treatment_id"],
        featured_media_id=values["featured_media_id"],
        featured_media=MediaRead.model_validate(media) if media else None,
        video_url=values["video_url"],
        consent_date=story.consent_date,
        consent_note=story.consent_note,
        published_at=story.published_at,
        lock_version=story.lock_version,
        created_at=story.created_at,
    )


async def get_story(db: AsyncSession, story_id: uuid.UUID) -> SuccessStory:
    story = await db.scalar(
        select(SuccessStory).where(SuccessStory.id == story_id, SuccessStory.deleted_at.is_(None))
    )
    if story is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Story not found")
    return story


def _unprocessable(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=detail)


def _conflict(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)


async def _check_references(db: AsyncSession, changes: dict[str, Any]) -> None:
    treatment_id = changes.get("treatment_id")
    if treatment_id is not None:
        found = await db.scalar(
            select(Treatment.id).where(Treatment.id == treatment_id, Treatment.deleted_at.is_(None))
        )
        if found is None:
            raise _unprocessable("treatment_id does not match an existing treatment")
    media_id = changes.get("featured_media_id")
    if media_id is not None and await db.get(Media, media_id) is None:
        raise _unprocessable("featured_media_id does not match an existing image")


async def _check_slug_free(db: AsyncSession, slug: str, story_id: uuid.UUID | None) -> None:
    """Slugs are unique among live stories (soft-deleted ones don't count)."""
    if slug in RESERVED_SLUGS:
        raise _unprocessable(f"The address '{slug}' is reserved. Please choose another one.")
    stmt = select(SuccessStory.id).where(
        SuccessStory.slug == slug, SuccessStory.deleted_at.is_(None)
    )
    if story_id is not None:
        stmt = stmt.where(SuccessStory.id != story_id)
    if await db.scalar(stmt) is not None:
        raise _conflict(f"The address '{slug}' is already used by another story")


def _check_lock(story: SuccessStory, lock_version: int) -> None:
    if lock_version != story.lock_version:
        raise _conflict("This story was changed in another window. Reload it and try again.")


async def _commit(db: AsyncSession) -> None:
    try:
        await db.commit()
    except IntegrityError:
        # Another save took the same slug between our check and this commit
        await db.rollback()
        raise _conflict("That address is already used by another story") from None


async def create_story(db: AsyncSession, story_in: StoryCreate) -> SuccessStory:
    values = story_in.model_dump()
    values["slug"] = values["slug"] or slugify(values["title"])
    if not values["slug"]:
        raise _unprocessable("Add a title with letters or numbers, or set the address")
    await _check_references(db, values)
    await _check_slug_free(db, values["slug"], None)

    story = SuccessStory(**values, status="draft")
    db.add(story)
    await _commit(db)
    await db.refresh(story)
    return story


async def update_story(db: AsyncSession, story: SuccessStory, story_in: StoryUpdate) -> bool:
    """Saves the edit. Returns True if the public site changed (so its cache needs a refresh)."""
    _check_lock(story, story_in.lock_version)
    changes = story_in.model_dump(exclude_unset=True, exclude={"lock_version"})
    await _check_references(db, changes)
    if "slug" in changes:
        await _check_slug_free(db, changes["slug"], story.id)

    content = {k: v for k, v in changes.items() if k in CONTENT_FIELDS}
    internal = {k: v for k, v in changes.items() if k not in CONTENT_FIELDS}
    is_live = story.status == "published"

    if is_live and content:
        # The live page stays as it is until the admin publishes these edits
        json_content = story_in.model_dump(mode="json", include=set(content))
        story.pending_changes = {**(story.pending_changes or {}), **json_content}
    else:
        for field, value in content.items():
            setattr(story, field, value)
    for field, value in internal.items():
        setattr(story, field, value)

    story.lock_version += 1
    await _commit(db)
    await db.refresh(story)
    # Unticking consent hides a live story from the public site straight away
    return is_live and "consent_obtained" in internal


async def publish_story(db: AsyncSession, story: SuccessStory, lock_version: int) -> None:
    """Makes the story (and any pending edits) live. Refused without consent (spec §7.1)."""
    _check_lock(story, lock_version)
    if not story.consent_obtained:
        raise _unprocessable("Tick “Consent obtained” before publishing this story")

    values = draft_values(story)
    if not has_text(values["content"]):
        raise _unprocessable("Write the story before publishing it")
    # The image or treatment may have been deleted since the edit was saved
    await _check_references(db, values)
    await _check_slug_free(db, values["slug"], story.id)
    old_slug = story.slug
    was_live = story.status == "published"
    for field, value in values.items():
        setattr(story, field, value)
    if was_live:
        # The old address may be shared or indexed: send its visitors to the new one (spec §9.2)
        await record_slug_redirect(db, STORY_REDIRECTS, old_slug, story.slug)

    now = utc_now()
    story.pending_changes = None
    story.status = "published"
    story.published_at = story.published_at or now
    story.lock_version += 1
    await _commit(db)
    await db.refresh(story)


async def delete_story(db: AsyncSession, story: SuccessStory) -> bool:
    """Soft-deletes the story. Returns True if it was on the public site."""
    story.deleted_at = utc_now()
    # Let go of the image, so the media library can delete it (the link is ON DELETE RESTRICT)
    story.featured_media_id = None
    story.pending_changes = None
    await db.commit()
    return story.status == "published"
