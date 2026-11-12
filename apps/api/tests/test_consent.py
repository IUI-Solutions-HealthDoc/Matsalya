"""Tests for GET /api/v1/consent-version and the current privacy policy version lookup."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app
from app.models.page import Page
from app.models.page_version import PageVersion


@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.version = None
    result = MagicMock()
    result.scalars.return_value.first.side_effect = lambda: db.version
    db.execute.return_value = result
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()  # runs even if the test fails


def has_condition(stmt, expected) -> bool:
    """True if `expected` is one of the WHERE conditions, in any order."""
    conditions = getattr(stmt.whereclause, "clauses", [stmt.whereclause])
    return any(c.compare(expected) for c in conditions)


def test_consent_version_returns_live_version(mock_db):
    mock_db.version = 3

    response = TestClient(app).get("/api/v1/consent-version")

    assert response.status_code == 200
    assert response.json() == {"data": {"version": 3}}


def test_consent_version_404_when_no_published_policy(mock_db):
    response = TestClient(app).get("/api/v1/consent-version")

    assert response.status_code == 404


def test_consent_version_only_counts_live_privacy_policy_with_snapshot(mock_db):
    TestClient(app).get("/api/v1/consent-version")
    stmt = mock_db.execute.call_args.args[0]

    assert has_condition(stmt, Page.slug == "privacy-policy")
    assert has_condition(stmt, Page.status == "published")
    assert has_condition(stmt, Page.deleted_at.is_(None))
    # The page's current version must have a saved PageVersion snapshot
    assert has_condition(stmt, PageVersion.version == Page.version)
