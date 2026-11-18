"""Admin page management: edit and publish the fixed static pages (spec §7.1).

The pages (about, facility, second-opinion, privacy-policy, terms) are routes in the
website's code, so the admin edits and publishes them but never creates, deletes or
renames one. A draft page is edited in place. A published page keeps its live values while
edits wait in pending_changes; publishing merges them.

The About and Facility galleries are saved and published the same way (app/services/page_gallery.py).

Publishing a legal page saves a numbered PageVersion snapshot: enquiry consent records the
privacy policy version the visitor agreed to, so every version's exact text is kept.
"""

import uuid
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import utc_now
from app.models.page import Page
from app.models.page_version import PageVersion
from app.schemas.page import (
    CONTENT_FIELDS,
    LEGAL_FIELDS,
    GalleryItemAdmin,
    PageAdmin,
    PageAdminListItem,
    PageUpdate,
)
from app.services import page_gallery
from app.services.rich_text import has_text

PAGES_WITH_SECTIONS = {"second-opinion"}  # pages with extra parts, e.g. "How it works" steps


def draft_values(page: Page) -> dict[str, Any]:
    """The page's public fields as the admin is editing them: live values plus pending edits."""
    values = {field: getattr(page, field) for field in CONTENT_FIELDS}
    if page.pending_changes:
        pending = PageUpdate.model_validate({"lock_version": 0, **page.pending_changes})
        values.update(pending.model_dump(exclude_unset=True, exclude={"lock_version", "gallery"}))
    return values


def to_list_item(page: Page) -> PageAdminListItem:
    return PageAdminListItem(
        id=page.id,
        slug=page.slug,
        title=draft_values(page)["title"],
        status=page.status,
        has_pending_changes=bool(page.pending_changes),
        is_legal=page.is_legal,
        version=page.version,
        updated_at=page.updated_at,
    )


def to_admin(page: Page, gallery: list[GalleryItemAdmin] | None = None) -> PageAdmin:
    """gallery: the draft gallery (page_gallery.draft_gallery), for About and Facility."""
    values = draft_values(page)
    return PageAdmin(
        **to_list_item(page).model_dump(),
        body=values["body"],
        sections=values["sections"],
        meta_title=values["meta_title"],
        meta_description=values["meta_description"],
        legal_reviewed_by=page.legal_reviewed_by,
        legal_reviewed_at=page.legal_reviewed_at,
        published_at=page.published_at,
        lock_version=page.lock_version,
        gallery=gallery or [],
    )


async def get_page(db: AsyncSession, page_id: uuid.UUID) -> Page:
    page = await db.scalar(select(Page).where(Page.id == page_id, Page.deleted_at.is_(None)))
    if page is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page not found")
    return page


def _unprocessable(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=detail)


def _check_lock(page: Page, lock_version: int) -> None:
    if lock_version != page.lock_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This page was changed in another window. Reload it and try again.",
        )


async def update_page(db: AsyncSession, page: Page, page_in: PageUpdate) -> None:
    """Saves the edit. A live page's content edits wait until publish, so nothing public changes."""
    _check_lock(page, page_in.lock_version)
    changes = page_in.model_dump(exclude_unset=True, exclude={"lock_version"})
    content = {k: v for k, v in changes.items() if k in CONTENT_FIELDS}
    legal = {k: v for k, v in changes.items() if k in LEGAL_FIELDS}
    if legal and not page.is_legal:
        raise _unprocessable("Legal review details are only for the Privacy Policy and Terms")
    if "sections" in content and page.slug not in PAGES_WITH_SECTIONS:
        raise _unprocessable("Only the Second Opinion page has steps")
    gallery = page_in.gallery if "gallery" in page_in.model_fields_set else None
    if gallery is not None:
        await page_gallery.check_entries(db, page, gallery)
        content["gallery"] = gallery

    if page.status == "published" and content:
        # The live page stays as it is until the admin publishes these edits
        json_content = page_in.model_dump(mode="json", include=set(content))
        page.pending_changes = {**(page.pending_changes or {}), **json_content}
    else:
        for field, value in content.items():
            if field != "gallery":
                setattr(page, field, value)
        if gallery is not None:
            await page_gallery.replace_rows(db, page, gallery)
    for field, value in legal.items():
        setattr(page, field, value)

    page.lock_version += 1
    await db.commit()
    await db.refresh(page)


async def _snapshot_legal_version(db: AsyncSession, page: Page) -> None:
    """Saves the text being published as the next PageVersion.

    The page's current version number is reused only if it has no snapshot yet (a legal page
    published for the first time); otherwise that text is already recorded, so this is the next.
    """
    current = await db.scalar(
        select(PageVersion.id).where(
            PageVersion.page_id == page.id, PageVersion.version == page.version
        )
    )
    if current is not None:
        page.version += 1
    db.add(PageVersion(page_id=page.id, version=page.version, title=page.title, body=page.body))


async def publish_page(db: AsyncSession, page: Page, lock_version: int) -> None:
    """Makes the page (and any pending edits) live. Legal pages get a new numbered version."""
    _check_lock(page, lock_version)
    if page.status == "published" and not page.pending_changes:
        raise _unprocessable("There are no changes to publish")
    values = draft_values(page)
    if not has_text(values["body"]):
        raise _unprocessable("Write the page content before publishing it")

    for field, value in values.items():
        setattr(page, field, value)
    gallery = page_gallery.pending_entries(page)
    if gallery is not None:
        await page_gallery.replace_rows(db, page, gallery)
    if page.is_legal:
        await _snapshot_legal_version(db, page)

    page.pending_changes = None
    page.status = "published"
    page.published_at = page.published_at or utc_now()
    page.lock_version += 1
    await db.commit()
    await db.refresh(page)
