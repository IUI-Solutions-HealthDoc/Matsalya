"""Gallery photos on the About and Facility pages (spec §9.3).

The live gallery is MediaAttachment rows (entity_type "page", category "gallery") pointing at
images in the media library. The gallery is saved and published with the rest of the page: on a
live page, an edited gallery waits in pending_changes["gallery"] and replaces the rows on
publish. Removing a photo only deletes its link: the image stays in the library.
"""

import uuid
from collections.abc import Sequence
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.media import Media, MediaAttachment
from app.models.page import Page
from app.schemas.media import MediaRead
from app.schemas.page import GalleryEntry, GalleryItemAdmin

GALLERY_PAGES = ("about", "facility")  # the public pages that show a gallery
ENTITY_TYPE = "page"
CATEGORY = "gallery"


def has_gallery(page: Page) -> bool:
    return page.slug in GALLERY_PAGES


def _gallery_rows(page_id: uuid.UUID):
    return select(MediaAttachment).where(
        MediaAttachment.entity_type == ENTITY_TYPE,
        MediaAttachment.entity_id == page_id,
        MediaAttachment.category == CATEGORY,
    )


async def list_photos(db: AsyncSession, page_id: uuid.UUID) -> list[MediaAttachment]:
    """The live gallery with its images, in display order."""
    stmt = (
        _gallery_rows(page_id)
        .order_by(MediaAttachment.order, MediaAttachment.id)
        .options(selectinload(MediaAttachment.media))  # async sessions can't lazy-load
    )
    return list((await db.execute(stmt)).scalars().all())


def pending_entries(page: Page) -> list[GalleryEntry] | None:
    """The gallery edits waiting to be published, or None if the gallery wasn't edited."""
    pending: list[dict[str, Any]] | None = (page.pending_changes or {}).get("gallery")
    if pending is None:
        return None
    return [GalleryEntry.model_validate(entry) for entry in pending]


async def _images(db: AsyncSession, entries: Sequence[GalleryEntry]) -> dict[uuid.UUID, Media]:
    """The library images these entries point at (documents and missing ids are left out)."""
    ids = [entry.media_id for entry in entries]
    if not ids:
        return {}
    stmt = select(Media).where(Media.id.in_(ids), Media.kind == "image")
    return {media.id: media for media in (await db.execute(stmt)).scalars().all()}


async def draft_gallery(db: AsyncSession, page: Page) -> list[GalleryItemAdmin]:
    """The gallery as the admin is editing it: pending edits if any, otherwise the live rows."""
    if not has_gallery(page):
        return []
    entries = pending_entries(page)
    if entries is None:
        return [
            GalleryItemAdmin(media=MediaRead.model_validate(row.media), caption=row.caption)
            for row in await list_photos(db, page.id)
        ]
    images = await _images(db, entries)
    return [
        GalleryItemAdmin(media=MediaRead.model_validate(images[e.media_id]), caption=e.caption)
        for e in entries
        if e.media_id in images
    ]


async def check_entries(db: AsyncSession, page: Page, entries: list[GalleryEntry]) -> None:
    """A saved gallery must be on a page that shows one, and hold only library images."""
    if not has_gallery(page):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Only the About and Facility pages have a photo gallery",
        )
    images = await _images(db, entries)
    if any(entry.media_id not in images for entry in entries):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Every gallery photo must be an image from the media library",
        )


async def replace_rows(db: AsyncSession, page: Page, entries: list[GalleryEntry]) -> None:
    """Makes the live gallery match these entries. Photos whose image has since left the
    library are skipped. The caller commits."""
    images = await _images(db, entries)
    await db.execute(
        delete(MediaAttachment).where(
            MediaAttachment.entity_type == ENTITY_TYPE,
            MediaAttachment.entity_id == page.id,
            MediaAttachment.category == CATEGORY,
        )
    )
    kept = [entry for entry in entries if entry.media_id in images]
    for order, entry in enumerate(kept):
        db.add(
            MediaAttachment(
                media_id=entry.media_id,
                entity_type=ENTITY_TYPE,
                entity_id=page.id,
                category=CATEGORY,
                caption=entry.caption or None,
                order=order,
            )
        )
