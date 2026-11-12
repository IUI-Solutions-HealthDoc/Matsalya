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
MIGRATION = (
    Path(__file__).parents[1] / "migrations/versions/c41d8a6f2e90_create_site_stats_table.py"
)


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


def test_migration_matches_model(monkeypatch):
    spec = importlib.util.spec_from_file_location("site_stats_migration", MIGRATION)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    fake_op = MagicMock()
    monkeypatch.setattr(migration, "op", fake_op)

    migration.upgrade()  # records the calls instead of touching a database

    name, *items = fake_op.create_table.call_args.args
    columns = {i.name: i for i in items if isinstance(i, sa.Column)}
    indexed = {call.args[2][0] for call in fake_op.create_index.call_args_list}

    assert name == "site_stats"
    assert set(columns) == set(COLS.keys())
    for col in COLS:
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
    assert set(item) == {"id", "label", "value", "note", "order"}
    assert "last_verified_at" not in item
    assert "source_note" not in item
    assert item["value"] == "5,000+"  # the live value, not the draft in pending_changes


def test_public_empty_list(mock_db):
    response = TestClient(app).get(URL)

    assert response.status_code == 200
    assert response.json() == {"data": []}
