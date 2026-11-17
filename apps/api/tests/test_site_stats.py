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

from app.core.database import get_db
from app.main import app
from app.models.site_stat import SiteStat
from tests.helpers import has_condition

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


@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.rows = []
    result = MagicMock()
    result.scalars.return_value.all.side_effect = lambda: db.rows
    db.execute.return_value = result
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()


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
