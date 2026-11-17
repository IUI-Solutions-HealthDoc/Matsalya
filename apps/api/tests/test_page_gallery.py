"""Tests for the About / Facility gallery, saved and published with the page (spec §9.3)."""

import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.auth import get_current_user
from app.core.database import get_db
from app.main import app
from app.models.media import Media, MediaAttachment
from app.models.page import Page
from app.models.user import User
from app.schemas.page import GalleryEntry, PageUpdate
from app.services import page_gallery as gallery
from app.services import pages as service

BODY = {
    "type": "doc",
    "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Hi"}]}],
}


def make_page(**overrides) -> Page:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "slug": "facility",
        "title": "Facility",
        "body": BODY,
        "version": 1,
        "is_legal": False,
        "status": "published",
        "pending_changes": None,
        "lock_version": 1,
        "updated_at": now,
    }
    return Page(**{**fields, **overrides})


def make_media(kind: str = "image") -> Media:
    media_id = uuid.uuid4()
    return Media(
        id=media_id,
        filename=f"{media_id}.jpg",
        url=f"https://cdn.example.com/{media_id}.jpg",
        key=f"media/{media_id}.jpg",
        kind=kind,
        alt_text="Embryology lab",
        mime_type="image/jpeg",
        size=1000,
        created_at=datetime.now(UTC),
    )


def make_row(page: Page, media: Media, order: int, caption: str | None = None) -> MediaAttachment:
    return MediaAttachment(
        id=uuid.uuid4(),
        media_id=media.id,
        media=media,
        entity_type="page",
        entity_id=page.id,
        category="gallery",
        caption=caption,
        order=order,
    )


def entry(media: Media, caption: str | None = None) -> dict:
    return {"media_id": str(media.id), "caption": caption}


def result(items: list) -> MagicMock:
    """What db.execute returns for a select: .scalars().all() gives these items."""
    found = MagicMock()
    found.scalars.return_value.all.return_value = items
    return found


def make_db(*results: list) -> AsyncMock:
    """A fake session whose db.execute calls return these results in turn (then empty ones)."""
    db = AsyncMock()
    db.add = MagicMock()
    queue = [result(items) for items in results]
    db.execute.side_effect = lambda *_: queue.pop(0) if queue else result([])
    return db


def added_rows(db: AsyncMock) -> list[MediaAttachment]:
    return [c.args[0] for c in db.add.call_args_list if isinstance(c.args[0], MediaAttachment)]


def deleted_rows(db: AsyncMock) -> bool:
    """True if one of the db.execute calls was a DELETE of the gallery rows."""
    return any(call.args[0].is_delete for call in db.execute.await_args_list)


async def assert_http_error(coro, status_code: int) -> None:
    with pytest.raises(HTTPException) as error:
        await coro
    assert error.value.status_code == status_code


def update(lock_version: int = 1, **fields) -> PageUpdate:
    return PageUpdate(lock_version=lock_version, **fields)


# ------------------------------------------------------------------------------
# 1. What a saved gallery may hold
# ------------------------------------------------------------------------------


def test_gallery_cannot_be_null():
    with pytest.raises(ValidationError):
        PageUpdate(lock_version=1, gallery=None)


def test_a_photo_can_only_be_in_the_gallery_once():
    media = make_media()
    with pytest.raises(ValidationError):
        update(gallery=[entry(media), entry(media)])


def test_gallery_size_is_limited():
    with pytest.raises(ValidationError):
        update(gallery=[entry(make_media()) for _ in range(51)])


def test_caption_is_trimmed_and_limited():
    assert GalleryEntry(media_id=uuid.uuid4(), caption="  Lab  ").caption == "Lab"
    with pytest.raises(ValidationError):
        GalleryEntry(media_id=uuid.uuid4(), caption="x" * 501)


@pytest.mark.parametrize(
    ("slug", "expected"), [("about", True), ("facility", True), ("terms", False)]
)
def test_only_about_and_facility_have_a_gallery(slug, expected):
    assert gallery.has_gallery(make_page(slug=slug)) is expected


async def test_saving_a_gallery_on_another_page_is_refused():
    page = make_page(slug="privacy-policy", is_legal=True)
    db = make_db()

    await assert_http_error(service.update_page(db, page, update(gallery=[])), 422)
    db.commit.assert_not_awaited()


@pytest.mark.parametrize("kind", ["missing", "document"])
async def test_saving_refuses_photos_that_are_not_library_images(kind):
    good, bad = make_media(), make_media(kind="document")
    db = make_db([good])  # the image lookup finds only the good one (documents are filtered out)
    ids = [entry(good), entry(bad) if kind == "document" else entry(make_media())]

    await assert_http_error(service.update_page(db, make_page(), update(gallery=ids)), 422)
    db.commit.assert_not_awaited()


# ------------------------------------------------------------------------------
# 2. Saving: a live page's gallery waits for publish, a draft page's is saved directly
# ------------------------------------------------------------------------------


async def test_saving_a_live_gallery_keeps_it_as_a_draft():
    first, second = make_media(), make_media()
    page = make_page(status="published")
    db = make_db([first, second])

    await service.update_page(db, page, update(gallery=[entry(second, "Room"), entry(first)]))

    assert page.pending_changes["gallery"] == [entry(second, "Room"), entry(first)]
    assert added_rows(db) == [] and not deleted_rows(db)  # the website keeps the old photos
    assert page.lock_version == 2
    db.commit.assert_awaited_once()


async def test_saving_a_draft_page_gallery_replaces_its_photos():
    first, second = make_media(), make_media()
    page = make_page(status="draft")
    db = make_db([first, second], [first, second])  # check, then replace

    await service.update_page(db, page, update(gallery=[entry(second, "Room"), entry(first, "")]))

    assert page.pending_changes is None
    assert deleted_rows(db)
    rows = added_rows(db)
    assert [(r.media_id, r.order, r.caption) for r in rows] == [
        (second.id, 0, "Room"),
        (first.id, 1, None),  # a blank caption is stored as none
    ]
    assert all(
        (r.entity_type, r.entity_id, r.category) == ("page", page.id, "gallery") for r in rows
    )


async def test_an_empty_gallery_removes_every_photo():
    page = make_page(status="draft")
    db = make_db()

    await service.update_page(db, page, update(gallery=[]))

    assert deleted_rows(db)
    assert added_rows(db) == []


async def test_saving_text_only_leaves_the_gallery_alone():
    page = make_page(status="published")
    db = make_db()

    await service.update_page(db, page, update(title="New title"))

    assert "gallery" not in page.pending_changes
    db.execute.assert_not_awaited()


# ------------------------------------------------------------------------------
# 3. Publishing
# ------------------------------------------------------------------------------


async def test_publish_puts_the_saved_gallery_live():
    media = make_media()
    page = make_page(status="published", pending_changes={"gallery": [entry(media, "Lab")]})
    db = make_db([media])

    await service.publish_page(db, page, lock_version=1)

    assert deleted_rows(db)
    [row] = added_rows(db)
    assert (row.media_id, row.caption, row.order) == (media.id, "Lab", 0)
    assert page.pending_changes is None
    db.commit.assert_awaited_once()


async def test_publish_without_gallery_edits_keeps_the_live_photos():
    page = make_page(status="published", pending_changes={"title": "New title"})
    db = make_db()

    await service.publish_page(db, page, lock_version=1)

    assert not deleted_rows(db)
    assert added_rows(db) == []


async def test_publish_skips_a_photo_whose_image_has_left_the_library():
    kept, gone = make_media(), make_media()
    page = make_page(pending_changes={"gallery": [entry(gone), entry(kept)]})
    db = make_db([kept])

    await service.publish_page(db, page, lock_version=1)

    assert [(r.media_id, r.order) for r in added_rows(db)] == [(kept.id, 0)]


# ------------------------------------------------------------------------------
# 4. The editor's view of the gallery
# ------------------------------------------------------------------------------


async def test_editor_shows_the_live_photos_when_nothing_is_pending():
    page = make_page()
    first, second = make_media(), make_media()
    db = make_db([make_row(page, first, 0, "Lab"), make_row(page, second, 1)])

    items = await gallery.draft_gallery(db, page)

    assert [(i.media.id, i.caption) for i in items] == [(first.id, "Lab"), (second.id, None)]


async def test_editor_shows_the_unpublished_gallery_in_its_saved_order():
    first, second = make_media(), make_media()
    page = make_page(
        pending_changes={"gallery": [entry(second, "Room"), entry(make_media()), entry(first)]}
    )
    db = make_db([first, second])  # the middle image has left the library

    items = await gallery.draft_gallery(db, page)

    assert [(i.media.id, i.caption) for i in items] == [(second.id, "Room"), (first.id, None)]


async def test_other_pages_show_no_gallery():
    db = make_db()

    assert await gallery.draft_gallery(db, make_page(slug="terms")) == []
    db.execute.assert_not_awaited()


def test_editor_endpoint_returns_the_gallery():
    media = make_media()
    page = make_page(pending_changes={"gallery": [entry(media, "Lab")]})
    admin = User(id=uuid.uuid4(), email="a@matsalya.com", role="admin", is_active=True)
    app.dependency_overrides[get_db] = lambda: make_db([media])
    app.dependency_overrides[get_current_user] = lambda: admin
    try:
        with patch.object(service, "get_page", AsyncMock(return_value=page)):
            response = TestClient(app).get(f"/api/v1/pages/admin/{page.id}")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["has_pending_changes"] is True
    assert [(g["media"]["id"], g["caption"]) for g in data["gallery"]] == [(str(media.id), "Lab")]
