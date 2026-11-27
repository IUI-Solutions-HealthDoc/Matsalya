"""Tests for the admin static pages endpoints: list, get, edit and publish (spec §7.1)."""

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
from app.models.page import Page
from app.models.page_version import PageVersion
from app.models.user import User
from app.schemas.page import PageUpdate
from app.services import pages as service

ANY_ID = uuid.uuid4()
ADMIN_ROUTES = [
    ("GET", "/api/v1/pages/admin"),
    ("GET", f"/api/v1/pages/admin/{ANY_ID}"),
    ("PATCH", f"/api/v1/pages/{ANY_ID}"),
    ("POST", f"/api/v1/pages/{ANY_ID}/publish"),
]
BODY = {
    "type": "doc",
    "content": [{"type": "paragraph", "content": [{"type": "text", "text": "About us"}]}],
}
NEW_BODY = {
    "type": "doc",
    "content": [{"type": "paragraph", "content": [{"type": "text", "text": "New text"}]}],
}


def make_page(**overrides) -> Page:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "slug": "about",
        "title": "About Matsalya",
        "body": BODY,
        "sections": None,
        "version": 1,
        "is_medical": False,
        "is_legal": False,
        "meta_title": "About us",
        "meta_description": "Who we are",
        "legal_reviewed_by": None,
        "legal_reviewed_at": None,
        "status": "draft",
        "published_at": None,
        "pending_changes": None,
        "lock_version": 3,
        "created_at": now,
        "updated_at": now,
    }
    fields.update(overrides)
    return Page(**fields)


def make_legal_page(**overrides) -> Page:
    defaults = {"slug": "privacy-policy", "title": "Privacy Policy", "is_legal": True}
    return make_page(**{**defaults, **overrides})


def make_db(has_snapshot: bool = False) -> AsyncMock:
    """A fake session. db.scalar answers the 'does this version have a snapshot?' lookup;
    db.execute answers the gallery lookups with an empty gallery."""
    db = AsyncMock()
    db.add = MagicMock()
    db.scalar.return_value = uuid.uuid4() if has_snapshot else None
    db.execute.return_value = MagicMock()
    db.execute.return_value.scalars.return_value.all.return_value = []
    return db


def added_versions(db: AsyncMock) -> list[PageVersion]:
    return [c.args[0] for c in db.add.call_args_list if isinstance(c.args[0], PageVersion)]


async def assert_http_error(coro, status_code: int) -> None:
    with pytest.raises(HTTPException) as error:
        await coro
    assert error.value.status_code == status_code


def as_admin(db):
    admin = User(id=uuid.uuid4(), email="a@matsalya.com", role="admin", is_active=True)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: admin


# ------------------------------------------------------------------------------
# 1. Admin-only routes
# ------------------------------------------------------------------------------


@pytest.mark.parametrize(("method", "url"), ADMIN_ROUTES)
def test_admin_routes_reject_anonymous_requests(method, url):
    app.dependency_overrides[get_db] = lambda: AsyncMock()
    try:
        response = TestClient(app).request(method, url)
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401


@pytest.mark.parametrize(("method", "url"), ADMIN_ROUTES)
def test_admin_routes_reject_roles_without_content_access(method, url):
    editor = User(id=uuid.uuid4(), email="e@matsalya.com", role="enquiry_handler", is_active=True)
    app.dependency_overrides[get_db] = lambda: AsyncMock()
    app.dependency_overrides[get_current_user] = lambda: editor
    try:
        response = TestClient(app).request(method, url)
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403


def test_admin_list_is_not_read_as_a_page_slug():
    # /admin must be matched before the public /{slug} route
    db = AsyncMock()
    result = MagicMock()
    result.scalars.return_value.all.return_value = [make_page(), make_legal_page(version=2)]
    db.execute.return_value = result
    as_admin(db)
    try:
        response = TestClient(app).get("/api/v1/pages/admin")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    rows = response.json()["data"]
    assert [r["slug"] for r in rows] == ["about", "privacy-policy"]
    assert rows[1]["is_legal"] is True
    assert rows[1]["version"] == 2


def test_admin_page_shows_pending_edits_and_legal_review():
    reviewed = datetime(2026, 10, 1, tzinfo=UTC)
    page = make_legal_page(
        status="published",
        pending_changes={"title": "Privacy Policy (2026)"},
        legal_reviewed_by="Adv. S. Kulkarni",
        legal_reviewed_at=reviewed,
    )
    as_admin(make_db())
    try:
        with patch.object(service, "get_page", AsyncMock(return_value=page)):
            response = TestClient(app).get(f"/api/v1/pages/admin/{page.id}")
    finally:
        app.dependency_overrides.clear()

    data = response.json()["data"]
    assert response.status_code == 200
    assert data["title"] == "Privacy Policy (2026)"  # the draft, not the live title
    assert data["has_pending_changes"] is True
    assert data["legal_reviewed_by"] == "Adv. S. Kulkarni"
    assert data["lock_version"] == 3
    assert data["sections"] is None  # only the Second Opinion page has sections (its steps)


async def test_get_page_404_when_missing_or_deleted():
    db = make_db()  # db.scalar returns None
    await assert_http_error(service.get_page(db, uuid.uuid4()), 404)


# ------------------------------------------------------------------------------
# 2. Input rules
# ------------------------------------------------------------------------------


def test_update_title_cannot_be_emptied():
    with pytest.raises(ValidationError):
        PageUpdate(lock_version=1, title=None)
    with pytest.raises(ValidationError):
        PageUpdate(lock_version=1, title="   ")


@pytest.mark.parametrize(
    ("field", "length"),
    [("title", 256), ("meta_title", 256), ("meta_description", 501), ("legal_reviewed_by", 256)],
)
def test_update_rejects_over_long_text(field, length):
    with pytest.raises(ValidationError):
        PageUpdate(lock_version=1, **{field: "x" * length})


def test_update_cannot_change_the_slug():
    edit = PageUpdate.model_validate({"lock_version": 1, "slug": "new-address"})
    assert "slug" not in edit.model_dump(exclude_unset=True)


def test_reviewed_on_accepts_a_plain_date():
    edit = PageUpdate.model_validate({"lock_version": 1, "legal_reviewed_at": "2026-10-01"})
    assert edit.legal_reviewed_at is not None
    assert edit.legal_reviewed_at.date().isoformat() == "2026-10-01"


# ------------------------------------------------------------------------------
# 3. Edit: drafts change in place, live pages keep edits pending
# ------------------------------------------------------------------------------


async def test_edit_draft_changes_fields_directly():
    page = make_page(status="draft")

    await service.update_page(make_db(), page, PageUpdate(lock_version=3, title="Our story"))

    assert page.title == "Our story"
    assert page.pending_changes is None
    assert page.lock_version == 4


async def test_edit_live_page_keeps_the_live_text():
    page = make_page(status="published")

    edit = PageUpdate(lock_version=3, title="New title", body=NEW_BODY)
    await service.update_page(make_db(), page, edit)

    assert page.title == "About Matsalya"  # the website still shows this
    assert page.body == BODY
    assert page.pending_changes == {"title": "New title", "body": NEW_BODY}
    assert service.draft_values(page)["title"] == "New title"  # what the admin sees


async def test_edit_live_page_adds_to_earlier_pending_edits():
    page = make_page(status="published", pending_changes={"title": "First edit"})

    await service.update_page(make_db(), page, PageUpdate(lock_version=3, meta_title="SEO"))

    assert page.pending_changes == {"title": "First edit", "meta_title": "SEO"}


async def test_legal_review_saves_directly_even_on_a_live_page():
    page = make_legal_page(status="published")
    reviewed = datetime(2026, 10, 1, tzinfo=UTC)

    edit = PageUpdate(lock_version=3, legal_reviewed_by="Adv. Rao", legal_reviewed_at=reviewed)
    await service.update_page(make_db(), page, edit)

    assert page.legal_reviewed_by == "Adv. Rao"  # internal record, not a pending edit
    assert page.legal_reviewed_at == reviewed
    assert page.pending_changes is None


async def test_legal_review_refused_on_other_pages():
    page = make_page()
    db = make_db()

    edit = PageUpdate(lock_version=3, legal_reviewed_by="Adv. Rao")
    await assert_http_error(service.update_page(db, page, edit), 422)
    db.commit.assert_not_awaited()


async def test_edit_refuses_out_of_date_lock_version():
    page = make_page()
    db = make_db()

    await assert_http_error(service.update_page(db, page, PageUpdate(lock_version=1)), 409)
    db.commit.assert_not_awaited()


STEPS = {"steps": [{"title": "Send a request", "description": "We call you."}]}


def second_opinion(**overrides) -> Page:
    return make_page(slug="second-opinion", title="Second Opinion", **overrides)


async def test_steps_on_a_draft_page_save_directly():
    page = second_opinion(status="draft")

    await service.update_page(make_db(), page, PageUpdate(lock_version=3, sections=STEPS))

    assert page.sections == STEPS and page.pending_changes is None


async def test_steps_on_a_live_page_wait_until_published():
    page = second_opinion(status="published", sections={"steps": []})

    await service.update_page(make_db(), page, PageUpdate(lock_version=3, sections=STEPS))

    assert page.sections == {"steps": []}  # the website still shows the old steps
    assert page.pending_changes == {"sections": STEPS}
    assert service.to_admin(page).sections.model_dump() == STEPS  # the admin sees the draft

    await service.publish_page(make_db(), page, lock_version=4)

    assert page.sections == STEPS and page.pending_changes is None


async def test_steps_refused_on_other_pages():
    page = make_page(slug="about")
    db = make_db()

    edit = PageUpdate(lock_version=3, sections=STEPS)
    await assert_http_error(service.update_page(db, page, edit), 422)
    db.commit.assert_not_awaited()


@pytest.mark.parametrize(
    "steps",
    [
        [{"title": "  ", "description": "We call you."}],  # blank title
        [{"title": "Send a request", "description": ""}],  # no description
        [{"title": "Step", "description": "Text."}] * 7,  # more than 6
    ],
)
def test_steps_must_be_complete_and_at_most_six(steps):
    with pytest.raises(ValidationError):
        PageUpdate(lock_version=3, sections={"steps": steps})


def test_edit_endpoint_does_not_refresh_the_website():
    page = make_page(status="published")
    as_admin(make_db())
    try:
        with (
            patch.object(service, "get_page", AsyncMock(return_value=page)),
            patch("app.api.v1.pages.revalidation.schedule") as schedule,
        ):
            response = TestClient(app).patch(
                f"/api/v1/pages/{page.id}", json={"lock_version": 3, "title": "Draft title"}
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["data"]["has_pending_changes"] is True
    schedule.assert_not_called()  # the live page hasn't changed


# ------------------------------------------------------------------------------
# 4. Publish
# ------------------------------------------------------------------------------


async def test_publish_makes_draft_live():
    page = make_page(status="draft")

    await service.publish_page(make_db(), page, lock_version=3)

    assert page.status == "published"
    assert page.published_at is not None
    assert page.lock_version == 4


async def test_publish_merges_pending_edits_and_keeps_first_publish_date():
    first = datetime(2026, 1, 1, tzinfo=UTC)
    page = make_page(
        status="published", published_at=first, pending_changes={"title": "New", "body": NEW_BODY}
    )

    await service.publish_page(make_db(), page, lock_version=3)

    assert page.title == "New"
    assert page.body == NEW_BODY
    assert page.pending_changes is None
    assert page.published_at == first


async def test_publish_refused_when_live_page_has_no_changes():
    page = make_page(status="published")
    db = make_db()

    await assert_http_error(service.publish_page(db, page, lock_version=3), 422)
    db.commit.assert_not_awaited()


@pytest.mark.parametrize("body", [None, {"type": "doc", "content": [{"type": "paragraph"}]}])
async def test_publish_refused_without_content(body):
    page = make_page(body=body)
    db = make_db()

    await assert_http_error(service.publish_page(db, page, lock_version=3), 422)
    assert page.status == "draft"
    db.commit.assert_not_awaited()


async def test_publish_refuses_out_of_date_lock_version():
    await assert_http_error(service.publish_page(make_db(), make_page(), lock_version=1), 409)


async def test_publish_content_page_saves_no_version():
    page = make_page(status="published", pending_changes={"title": "New"})
    db = make_db()

    await service.publish_page(db, page, lock_version=3)

    assert page.version == 1
    assert added_versions(db) == []


async def test_publish_legal_page_saves_next_version():
    page = make_legal_page(status="published", version=2, pending_changes={"body": NEW_BODY})
    db = make_db(has_snapshot=True)  # version 2's text is already recorded

    await service.publish_page(db, page, lock_version=3)

    assert page.version == 3
    [snapshot] = added_versions(db)
    assert (snapshot.page_id, snapshot.version, snapshot.body) == (page.id, 3, NEW_BODY)
    assert snapshot.title == "Privacy Policy"


async def test_first_publish_of_legal_page_records_its_current_version():
    page = make_legal_page(status="draft", version=1)
    db = make_db(has_snapshot=False)

    await service.publish_page(db, page, lock_version=3)

    assert page.version == 1  # no earlier text to keep, so it stays version 1
    [snapshot] = added_versions(db)
    assert snapshot.version == 1
    assert snapshot.body == BODY


def test_publish_endpoint_refreshes_that_page():
    page = make_page(status="published", pending_changes={"title": "New"})
    as_admin(make_db())
    try:
        with (
            patch.object(service, "get_page", AsyncMock(return_value=page)),
            patch("app.api.v1.pages.revalidation.schedule") as schedule,
        ):
            response = TestClient(app).post(
                f"/api/v1/pages/{page.id}/publish", json={"lock_version": 3}
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["data"]["title"] == "New"
    schedule.assert_called_once()
    assert schedule.call_args.args[1] == ["pages", "page:about", "home"]
