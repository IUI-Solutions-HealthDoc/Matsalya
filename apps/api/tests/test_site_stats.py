"""Tests for SiteStat: model, migration and public GET /stats (mocked DB)."""

import importlib.util
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import cast
from unittest.mock import AsyncMock, MagicMock

import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError

from app.core.database import get_db
from app.main import app
from app.models.site_stat import SiteStat
from tests.helpers import has_condition, log_in, record_refreshes

URL = "/api/v1/stats"
COLS = cast(sa.Table, SiteStat.__table__).c
VERSIONS = Path(__file__).parents[1] / "migrations/versions"
MIGRATION = VERSIONS / "c41d8a6f2e90_create_site_stats_table.py"
KEY_MIGRATION = VERSIONS / "9b3e5d2a7c41_site_stat_key.py"
KEY_INDEX_WHERE = "deleted_at IS NULL AND key IS NOT NULL"


def sql_type(col) -> str:
    return str(col.type.compile(dialect=postgresql.dialect()))


def make_stat(**overrides) -> SiteStat:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "label": "Babies born",
        "value": "5,000+",
        "note": "Since 2010",
        "source_note": "Clinic register, checked by the admin",  # internal
        "last_verified_at": now,  # internal
        "order": 1,
        "status": "published",
        "pending_changes": {"value": "6,000+"},  # internal
        "lock_version": 2,
        "created_at": now,
        "updated_at": now,
    }
    fields.update(overrides)
    return SiteStat(**fields)


def fill_db_defaults(obj) -> None:
    """Stands in for refresh(): fills the values Postgres would generate."""
    now = datetime.now(UTC)
    obj.id, obj.created_at, obj.updated_at = obj.id or uuid.uuid4(), now, now


@pytest.fixture
def mock_db():
    """A fake session. Set .rows (lists), .stat (one by id) and .number (next position) per test."""
    db = AsyncMock()
    db.add = MagicMock()  # Session.add is not async
    db.rows, db.stat, db.number = [], make_stat(), 0
    result = MagicMock()
    result.scalars.return_value.all.side_effect = lambda: db.rows
    db.execute.return_value = result
    db.scalar.side_effect = lambda stmt: (
        db.stat if stmt.column_descriptions[0]["expr"] is SiteStat else db.number
    )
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


@pytest.fixture
def sent_query(mock_db):
    TestClient(app).get(URL)
    return mock_db.execute.call_args.args[0]


# ------------------------------------------------------------------------------
# 1. Model and migration
# ------------------------------------------------------------------------------


def test_site_stat_has_publishing_columns():
    assert {"status", "pending_changes", "lock_version"} <= set(COLS.keys())


def test_site_stat_value_is_text():
    # Text, so values like "5,000+" and "65%" can be stored as written
    assert sql_type(COLS.value) == "VARCHAR(50)"


def run_migration(monkeypatch, path, existing_rows=0):
    """Runs a migration's upgrade() against a fake `op` that records the calls."""
    spec = importlib.util.spec_from_file_location(path.stem, path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    fake_op = MagicMock()
    fake_op.get_bind.return_value.scalar.return_value = existing_rows  # rows already in the table
    monkeypatch.setattr(migration, "op", fake_op)
    migration.upgrade()
    return migration, fake_op


def test_migration_matches_model(monkeypatch):
    _, fake_op = run_migration(monkeypatch, MIGRATION)

    name, *items = fake_op.create_table.call_args.args
    columns = {i.name: i for i in items if isinstance(i, sa.Column)}
    indexed = {call.args[2][0] for call in fake_op.create_index.call_args_list}

    assert name == "site_stats"
    assert set(columns) == set(COLS.keys()) - {"key"}  # key is added by a later migration
    for col in (c for c in COLS if c.name != "key"):
        assert sql_type(columns[col.name]) == sql_type(col), col.name
        assert columns[col.name].nullable == col.nullable, col.name
    assert indexed == {col.name for col in COLS if col.index}


# ------------------------------------------------------------------------------
# 2. Public GET /api/v1/stats (mocked DB can't filter or sort, so inspect the query)
# ------------------------------------------------------------------------------


def test_public_excludes_drafts(sent_query):
    assert has_condition(sent_query, SiteStat.status == "published")


def test_public_excludes_soft_deleted(sent_query):
    assert has_condition(sent_query, SiteStat.deleted_at.is_(None))


def test_public_sorted_by_order_then_label(sent_query):
    clauses = sent_query._order_by_clauses

    assert len(clauses) == 2
    assert clauses[0].compare(COLS.order) and clauses[1].compare(COLS.label)


def test_public_response_has_only_public_fields(mock_db):
    mock_db.rows = [make_stat()]

    body = TestClient(app).get(URL).json()
    item = body["data"][0]

    assert set(body) == {"data"}
    assert set(item) == {"id", "key", "label", "value", "note", "order"}
    assert "last_verified_at" not in item
    assert "source_note" not in item
    assert item["value"] == "5,000+"  # the live value, not the draft in pending_changes


def test_public_empty_list(mock_db):
    response = TestClient(app).get(URL)

    assert response.status_code == 200
    assert response.json() == {"data": []}


# ------------------------------------------------------------------------------
# 3. key: a fixed name for stats used in set places (e.g. the homepage badge)
# ------------------------------------------------------------------------------


def test_key_is_optional_short_text():
    assert COLS.key.nullable
    assert sql_type(COLS.key) == "VARCHAR(50)"


def test_two_live_stats_cannot_share_a_key():
    (index,) = [i for i in cast(sa.Table, SiteStat.__table__).indexes if i.unique]

    assert [c.name for c in index.columns] == ["key"]
    # Deleted stats and stats without a key don't count, so a key can be reused after a delete
    assert str(index.dialect_options["postgresql"]["where"]) == KEY_INDEX_WHERE


def test_key_migration_matches_model(monkeypatch):
    _, fake_op = run_migration(monkeypatch, KEY_MIGRATION)

    table, column = fake_op.add_column.call_args.args
    index = fake_op.create_index.call_args

    assert table == "site_stats" and column.name == "key"
    assert sql_type(column) == sql_type(COLS.key) and column.nullable
    assert index.args == ("uq_site_stats_key_active", "site_stats", ["key"])
    assert index.kwargs["unique"]
    assert str(index.kwargs["postgresql_where"]) == KEY_INDEX_WHERE


def test_key_migration_adds_old_homepage_numbers_as_drafts_to_an_empty_table(monkeypatch):
    _, fake_op = run_migration(monkeypatch, KEY_MIGRATION, existing_rows=0)

    rows = fake_op.bulk_insert.call_args.args[1]

    assert [r["value"] for r in rows] == ["1,800+", "10,000", "100%", "4.9/5"]
    assert {r["status"] for r in rows} == {"draft"}  # unconfirmed placeholders, never live
    assert {r["key"] for r in rows} - {None} == {"families-supported", "patient-rating"}


def test_key_migration_leaves_existing_stats_alone(monkeypatch):
    _, fake_op = run_migration(monkeypatch, KEY_MIGRATION, existing_rows=3)

    fake_op.bulk_insert.assert_not_called()


def test_key_migration_downgrade_removes_only_the_placeholders(monkeypatch):
    migration, fake_op = run_migration(monkeypatch, KEY_MIGRATION)

    migration.downgrade()
    delete = fake_op.execute.call_args.args[0]

    assert delete.whereclause.right.value == migration.PLACEHOLDER_NOTE
    fake_op.drop_column.assert_called_once_with("site_stats", "key")


# ------------------------------------------------------------------------------
# 4. Admin: edits go live directly, protected by lock_version
# ------------------------------------------------------------------------------

LIVE_TAGS = [["stats", "home"]]
ADMIN_ROUTES = [
    ("get", "/all"),
    ("post", ""),
    ("post", "/reorder"),
    ("patch", "/{id}"),
    ("post", "/{id}/publish"),
    ("delete", "/{id}"),
]


def call(method, path, body=None):
    url = URL + path.replace("{id}", str(uuid.uuid4()))
    return TestClient(app).request(method, url, json=body)


def test_admin_list_includes_drafts_and_internal_fields(mock_db):
    mock_db.rows = [make_stat(status="draft", last_verified_at=None), make_stat()]

    data = call("get", "/all").json()["data"]
    query = mock_db.execute.call_args.args[0]

    assert [s["status"] for s in data] == ["draft", "published"]
    assert {"source_note", "last_verified_at", "lock_version"} <= set(data[0])
    assert has_condition(query, SiteStat.deleted_at.is_(None))
    assert not has_condition(query, SiteStat.status == "published")


def test_create_saves_a_draft_last_in_order(mock_db, refreshed):
    mock_db.number = 4  # stats already at positions 0..3

    response = call("post", "", {"label": "Babies born", "value": "5,000+"})
    saved = mock_db.add.call_args.args[0]

    assert response.status_code == 201
    assert (saved.status, saved.order, saved.lock_version) == ("draft", 4, 1)
    assert refreshed == []  # a draft isn't on the website


@pytest.mark.parametrize("bad", [{"label": ""}, {"value": "x" * 51}, {"key": "Not Valid"}])
def test_create_rejects_invalid_input(mock_db, bad):
    response = call("post", "", {"label": "Babies born", "value": "5,000+", **bad})

    assert response.status_code == 422
    mock_db.add.assert_not_called()


def test_duplicate_key_is_409(mock_db):
    mock_db.commit.side_effect = IntegrityError("insert", {}, Exception("uq_site_stats_key_active"))

    response = call("post", "", {"label": "Rating", "value": "4.9/5", "key": "patient-rating"})

    assert response.status_code == 409
    assert response.json()["detail"] == "That key is already used by another stat"
    mock_db.rollback.assert_awaited_once()


def test_edit_goes_live_and_marks_verified_only_when_the_value_changes(mock_db, refreshed):
    stat = mock_db.stat = make_stat(last_verified_at=None, lock_version=2)

    call("patch", f"/{stat.id}", {"lock_version": 2, "label": "Babies"})
    assert (stat.label, stat.lock_version, stat.last_verified_at) == ("Babies", 3, None)

    call("patch", f"/{stat.id}", {"lock_version": 3, "value": "6,000+"})
    assert (stat.value, stat.lock_version) == ("6,000+", 4)
    assert stat.last_verified_at is not None
    assert refreshed == LIVE_TAGS * 2  # published, so the homepage refreshes each time


def test_stale_lock_version_is_409_and_saves_nothing(mock_db):
    stat = mock_db.stat = make_stat(lock_version=5)

    response = call("patch", f"/{stat.id}", {"lock_version": 4, "label": "Changed"})

    assert response.status_code == 409
    assert stat.label == "Babies born" and stat.lock_version == 5
    mock_db.commit.assert_not_awaited()


def test_editing_a_draft_refreshes_nothing(mock_db, refreshed):
    stat = mock_db.stat = make_stat(status="draft")

    call("patch", f"/{stat.id}", {"lock_version": stat.lock_version, "value": "1"})

    assert refreshed == []


def test_publish(mock_db, refreshed):
    stat = mock_db.stat = make_stat(status="draft", last_verified_at=None, lock_version=1)

    response = call("post", f"/{stat.id}/publish")

    assert response.status_code == 200
    assert stat.status == "published" and stat.lock_version == 2
    assert stat.published_at is not None and stat.last_verified_at is not None
    assert refreshed == LIVE_TAGS


def test_reorder_sets_order_in_the_given_sequence(mock_db, refreshed):
    a, b, c = mock_db.rows = [make_stat(order=n) for n in (5, 6, 7)]

    response = call("post", "/reorder", {"ids": [str(c.id), str(a.id), str(b.id)]})

    assert response.status_code == 200
    assert (c.order, a.order, b.order) == (0, 1, 2)
    assert refreshed == LIVE_TAGS


@pytest.mark.parametrize("ids", ["missing", "unknown", "repeated"])
def test_reorder_needs_every_stat_exactly_once(mock_db, ids):
    a, b = mock_db.rows = [make_stat(), make_stat()]
    sent = {
        "missing": [a.id],
        "unknown": [a.id, b.id, uuid.uuid4()],
        "repeated": [a.id, a.id, b.id],
    }

    response = call("post", "/reorder", {"ids": [str(i) for i in sent[ids]]})

    assert response.status_code == 422
    mock_db.commit.assert_not_awaited()


@pytest.mark.parametrize(("status", "expected"), [("published", LIVE_TAGS), ("draft", [])])
def test_delete_is_soft_and_refreshes_only_if_public(mock_db, refreshed, status, expected):
    stat = mock_db.stat = make_stat(status=status)

    response = call("delete", f"/{stat.id}")

    assert response.status_code == 204
    assert stat.deleted_at is not None
    mock_db.delete.assert_not_called()  # the row stays in the table
    assert refreshed == expected


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("patch", "/{id}", {"lock_version": 1}),
        ("post", "/{id}/publish", None),
        ("delete", "/{id}", None),
    ],
)
def test_unknown_or_deleted_stat_is_404(mock_db, method, path, body):
    mock_db.stat = None

    response = call(method, path, body)

    assert response.status_code == 404
    assert has_condition(mock_db.scalar.call_args.args[0], SiteStat.deleted_at.is_(None))


@pytest.mark.parametrize(("method", "path"), ADMIN_ROUTES)
def test_admin_routes_need_login(mock_db, method, path):
    log_in(None)

    assert call(method, path, {}).status_code == 401
    mock_db.commit.assert_not_awaited()


@pytest.mark.parametrize(("method", "path"), ADMIN_ROUTES)
def test_admin_routes_reject_roles_without_content_access(mock_db, method, path):
    log_in("enquiry_handler")

    assert call(method, path, {}).status_code == 403
    mock_db.commit.assert_not_awaited()


def test_public_list_needs_no_login(mock_db):
    log_in(None)

    assert call("get", "").status_code == 200
