"""Tests for the treatment admin: create and edit, drafts of edits to live treatments (mocked DB)."""

import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app
from app.models.treatment import Treatment
from tests.helpers import has_condition, log_in, record_refreshes

URL = "/api/v1/treatments"
STEP = {"title": "Stimulation", "description": "Daily injections.", "duration": "10–12 days"}


def make_treatment(**overrides) -> Treatment:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "slug": "ivf",
        "title": "IVF",
        "short_description": "In vitro fertilisation",
        "who_its_for": [{"title": "Blocked tubes", "text": "When tubes are blocked."}],
        "process_steps": [STEP],
        "body": {"type": "doc", "content": []},
        "order": 0,
        "status": "published",
        "pending_changes": None,
        "lock_version": 3,
        "created_at": now,
        "updated_at": now,
    }
    fields.update(overrides)
    return Treatment(**fields)


def fill_db_defaults(obj) -> None:
    """Stands in for refresh(): fills the values Postgres would generate."""
    now = datetime.now(UTC)
    obj.id, obj.created_at, obj.updated_at = obj.id or uuid.uuid4(), now, now


@pytest.fixture
def mock_db():
    """A fake session. Per test, set .treatment (one by id), .slug_owner (id already using a
    slug, or None), .media (image found by id, or None), .number (next position) and .rows."""
    db = AsyncMock()
    db.add = MagicMock()  # Session.add is not async
    db.treatment, db.slug_owner, db.media, db.number, db.rows = make_treatment(), None, None, 0, []

    def scalar(stmt):
        expr = stmt.column_descriptions[0]["expr"]
        if expr is Treatment:
            return db.treatment
        return db.slug_owner if expr is Treatment.id else db.number

    result = MagicMock()
    result.scalars.return_value.all.side_effect = lambda: db.rows
    result.scalar_one_or_none.side_effect = lambda: db.rows[0] if db.rows else None
    db.execute.return_value = result
    db.scalar.side_effect = scalar
    db.get.side_effect = lambda model, id: db.media
    db.refresh.side_effect = fill_db_defaults
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def admin_logged_in():
    """Every test runs as a logged-in admin unless it says otherwise."""
    log_in("admin")
    yield
    log_in(None)


@pytest.fixture(autouse=True)
def refreshed(monkeypatch):
    return record_refreshes(monkeypatch)


def call(method, path, body=None):
    return TestClient(app).request(method, URL + path, json=body)


# ------------------------------------------------------------------------------
# 1. Create
# ------------------------------------------------------------------------------


def test_create_saves_a_draft_with_a_slug_from_the_title(mock_db, refreshed):
    mock_db.number = 4  # treatments already at positions 0..3

    response = call("post", "", {"title": "Egg Freezing & Storage", "process_steps": [STEP]})
    saved = mock_db.add.call_args.args[0]

    assert response.status_code == 201
    assert (saved.slug, saved.status, saved.order, saved.lock_version) == (
        "egg-freezing-storage",
        "draft",
        4,
        1,
    )
    assert response.json()["data"]["process_steps"] == [STEP]
    assert refreshed == []  # a draft isn't on the website


def test_create_refuses_a_slug_used_by_another_live_treatment(mock_db):
    mock_db.slug_owner = uuid.uuid4()

    response = call("post", "", {"title": "IVF"})
    slug_query = mock_db.scalar.call_args_list[0].args[0]

    assert response.status_code == 409
    # Deleted treatments don't count, so their slug can be reused
    assert has_condition(slug_query, Treatment.deleted_at.is_(None))
    mock_db.add.assert_not_called()


@pytest.mark.parametrize(
    "body",
    [
        {"title": "IVF", "featured_media_id": str(uuid.uuid4())},  # no such image
        {"title": "!!!"},  # nothing to make a slug from
        {"title": "IVF", "slug": "Not Valid"},
        {"title": "IVF", "process_steps": [{"title": "No description"}]},
    ],
)
def test_create_rejects_invalid_input(mock_db, body):
    assert call("post", "", body).status_code == 422
    mock_db.add.assert_not_called()


# ------------------------------------------------------------------------------
# 2–4. Edit: drafts in place, live treatments as pending changes, lock_version
# ------------------------------------------------------------------------------


def test_editing_a_draft_saves_in_place(mock_db):
    treatment = mock_db.treatment = make_treatment(status="draft")

    response = call("patch", f"/{treatment.id}", {"lock_version": 3, "title": "IVF Treatment"})

    assert response.status_code == 200
    assert treatment.title == "IVF Treatment" and treatment.pending_changes is None
    assert treatment.lock_version == 4


def test_editing_a_live_treatment_keeps_the_live_page(mock_db, refreshed):
    treatment = mock_db.treatment = make_treatment()
    body = {"lock_version": 3, "title": "IVF Treatment", "process_steps": [STEP, STEP]}

    response = call("patch", f"/{treatment.id}", body)
    data = response.json()["data"]

    assert treatment.title == "IVF" and len(treatment.process_steps) == 1  # live values unchanged
    assert treatment.pending_changes["title"] == "IVF Treatment"
    assert (data["title"], len(data["process_steps"])) == ("IVF Treatment", 2)  # the draft view
    assert data["has_pending_changes"] and treatment.lock_version == 4
    assert refreshed == []  # nothing public changed


def test_admin_list_shows_unpublished_changes(mock_db):
    mock_db.rows = [make_treatment(pending_changes={"title": "IVF Treatment"})]

    (row,) = call("get", "/admin").json()["data"]

    assert row["title"] == "IVF Treatment" and row["has_pending_changes"]


def test_stale_lock_version_is_409_and_saves_nothing(mock_db):
    treatment = mock_db.treatment = make_treatment(lock_version=5)

    response = call("patch", f"/{treatment.id}", {"lock_version": 4, "title": "Changed"})

    assert response.status_code == 409
    assert treatment.title == "IVF" and treatment.lock_version == 5
    mock_db.commit.assert_not_awaited()


def test_edit_refuses_a_slug_taken_by_another_treatment(mock_db):
    treatment = mock_db.treatment = make_treatment(status="draft")
    mock_db.slug_owner = uuid.uuid4()

    response = call("patch", f"/{treatment.id}", {"lock_version": 3, "slug": "icsi"})

    assert response.status_code == 409 and treatment.slug == "ivf"


@pytest.mark.parametrize(("method", "path"), [("get", "/admin/{id}"), ("patch", "/{id}")])
def test_unknown_or_deleted_treatment_is_404(mock_db, method, path):
    mock_db.treatment = None

    response = call(method, path.replace("{id}", str(uuid.uuid4())), {"lock_version": 1})

    assert response.status_code == 404
    assert has_condition(mock_db.scalar.call_args.args[0], Treatment.deleted_at.is_(None))


# ------------------------------------------------------------------------------
# 9–10. Login, and the public pages never show drafts or pending edits
# ------------------------------------------------------------------------------

ADMIN_ROUTES = [("get", "/admin"), ("get", "/admin/{id}"), ("post", ""), ("patch", "/{id}")]


@pytest.mark.parametrize(("method", "path"), ADMIN_ROUTES)
@pytest.mark.parametrize(("role", "expected"), [(None, 401), ("editor", 403)])
def test_admin_routes_need_an_admin(mock_db, method, path, role, expected):
    log_in(role)

    response = call(method, path.replace("{id}", str(uuid.uuid4())), {"lock_version": 1})

    assert response.status_code == expected
    mock_db.commit.assert_not_awaited()


def test_public_pages_need_no_login_and_show_live_values(mock_db):
    log_in(None)
    mock_db.rows = [make_treatment(pending_changes={"title": "Unpublished title"})]

    assert call("get", "").status_code == 200
    detail = call("get", "/ivf").json()["data"]

    assert detail["title"] == "IVF"  # never the pending edit
