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
from app.models.media import Media, MediaAttachment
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
    db.gallery = []
    result = MagicMock()
    result.scalars.return_value.first.side_effect = lambda: db.page  # the page query
    result.scalars.return_value.all.side_effect = lambda: db.gallery  # the gallery query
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


def test_get_page_returns_published_steps_never_pending_ones(mock_db):
    live = {"steps": [{"title": "Send a request", "description": "We call you."}]}
    pending = {"steps": [{"title": "Unpublished", "description": "Draft step."}]}
    mock_db.page = make_page(
        slug="second-opinion", sections=live, pending_changes={"sections": pending}
    )

    data = TestClient(app).get("/api/v1/pages/second-opinion").json()["data"]

    assert data["sections"] == live


def test_get_page_404_when_missing(mock_db):
    response = TestClient(app).get("/api/v1/pages/does-not-exist")

    assert response.status_code == 404


def test_get_page_excludes_drafts_and_soft_deleted(mock_db):
    TestClient(app).get("/api/v1/pages/Privacy-Policy")
    stmt = mock_db.execute.call_args_list[0].args[0]

    assert has_condition(stmt, Page.slug == "privacy-policy")  # slug is normalised
    assert has_condition(stmt, Page.status == "published")
    assert has_condition(stmt, Page.deleted_at.is_(None))


# ------------------------------------------------------------------------------
# Gallery (MediaAttachment rows) on GET /api/v1/pages/{slug}
# ------------------------------------------------------------------------------


def make_photo(order: int, caption: str | None = None) -> MediaAttachment:
    media = Media(
        id=uuid.uuid4(),
        filename=f"photo-{order}.jpg",
        url=f"https://cdn.example.com/media/photo-{order}.jpg",
        key=f"media/2026/photo-{order}.jpg",  # internal: must not reach the public
        kind="image",
        alt_text=f"Photo {order}",
        mime_type="image/jpeg",
        size=12345,
        width=1200,
        height=800,
        uploaded_by=uuid.uuid4(),  # internal: must not reach the public
    )
    return MediaAttachment(
        id=uuid.uuid4(),
        media_id=media.id,
        media=media,
        entity_type="page",
        entity_id=uuid.uuid4(),
        category="gallery",
        caption=caption,
        order=order,
    )


def test_get_page_returns_gallery_with_public_fields_only(mock_db):
    mock_db.page = make_page(slug="facility")
    mock_db.gallery = [make_photo(0, caption="Embryology lab"), make_photo(1)]

    gallery = TestClient(app).get("/api/v1/pages/facility").json()["data"]["gallery"]

    assert gallery == [
        {
            "url": "https://cdn.example.com/media/photo-0.jpg",
            "alt_text": "Photo 0",
            "width": 1200,
            "height": 800,
            "caption": "Embryology lab",
        },
        {
            "url": "https://cdn.example.com/media/photo-1.jpg",
            "alt_text": "Photo 1",
            "width": 1200,
            "height": 800,
            "caption": None,
        },
    ]


def test_get_page_without_gallery_returns_empty_list(mock_db):
    mock_db.page = make_page()

    data = TestClient(app).get("/api/v1/pages/privacy-policy").json()["data"]

    assert data["gallery"] == []


def test_gallery_query_reads_this_pages_gallery_in_order(mock_db):
    mock_db.page = make_page(slug="facility")

    TestClient(app).get("/api/v1/pages/facility")
    stmt = mock_db.execute.call_args_list[1].args[0]

    assert has_condition(stmt, MediaAttachment.entity_type == "page")
    assert has_condition(stmt, MediaAttachment.entity_id == mock_db.page.id)
    assert has_condition(stmt, MediaAttachment.category == "gallery")
    assert stmt._order_by_clauses[0].compare(MediaAttachment.__table__.c.order)


def test_missing_page_skips_gallery_query(mock_db):
    TestClient(app).get("/api/v1/pages/does-not-exist")

    assert mock_db.execute.await_count == 1
