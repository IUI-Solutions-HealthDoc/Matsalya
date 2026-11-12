import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Index
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateIndex

from app.core.database import get_db
from app.main import app
from app.models.page import Page

PRIVATE_FIELDS = {"pending_changes", "lock_version", "status", "deleted_at", "legal_reviewed_by"}


def _slug_indexes() -> list[Index]:
    return [ix for ix in Page.__table__.indexes if [c.name for c in ix.columns] == ["slug"]]


def test_page_slug_has_one_unique_index():
    indexes = _slug_indexes()

    assert len(indexes) == 1
    assert indexes[0].unique is True


def test_page_slug_unique_index_ignores_soft_deleted_rows():
    (index,) = _slug_indexes()

    sql = str(CreateIndex(index).compile(dialect=postgresql.dialect()))

    assert sql == (
        "CREATE UNIQUE INDEX uq_pages_slug_active ON pages (slug) WHERE deleted_at IS NULL"
    )


def test_page_slug_column_is_not_fully_unique():
    # A plain unique=True would block reusing a soft-deleted page's slug
    assert not Page.__table__.c.slug.unique


# ------------------------------------------------------------------------------
# GET /api/v1/pages/{slug} (Mocked DB query and response shape)
# ------------------------------------------------------------------------------


def make_page(**overrides) -> Page:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "slug": "privacy-policy",
        "title": "Privacy Policy",
        "body": {"type": "doc", "content": []},
        "version": 2,
        "is_medical": False,
        "is_legal": True,
        "status": "published",
        "published_at": now,
        "created_at": now,
        "updated_at": now,
        # Internal fields
        "pending_changes": {"title": "Unpublished draft title"},
        "lock_version": 4,
        "legal_reviewed_by": "Reviewer Name",
    }
    fields.update(overrides)
    return Page(**fields)


@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.page = None
    result = MagicMock()
    result.scalars.return_value.first.side_effect = lambda: db.page
    db.execute.return_value = result
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()  # runs even if the test fails


def has_condition(stmt, expected) -> bool:
    """True if `expected` is one of the WHERE conditions, in any order."""
    conditions = getattr(stmt.whereclause, "clauses", [stmt.whereclause])
    return any(c.compare(expected) for c in conditions)


def test_get_page_returns_live_content_only(mock_db):
    mock_db.page = make_page()

    response = TestClient(app).get("/api/v1/pages/privacy-policy")
    data = response.json()["data"]

    assert response.status_code == 200
    assert data["title"] == "Privacy Policy"  # the live title, not the draft in pending_changes
    assert data["version"] == 2
    assert PRIVATE_FIELDS.isdisjoint(data)


def test_get_page_404_when_missing(mock_db):
    response = TestClient(app).get("/api/v1/pages/does-not-exist")

    assert response.status_code == 404


def test_get_page_excludes_drafts_and_soft_deleted(mock_db):
    TestClient(app).get("/api/v1/pages/Privacy-Policy")
    stmt = mock_db.execute.call_args.args[0]

    assert has_condition(stmt, Page.slug == "privacy-policy")  # slug is normalised
    assert has_condition(stmt, Page.status == "published")
    assert has_condition(stmt, Page.deleted_at.is_(None))
