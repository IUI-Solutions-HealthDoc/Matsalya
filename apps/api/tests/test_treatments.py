"""Tests for Treatment: public schemas, list and detail endpoints, and slug unique index."""

import uuid
from datetime import UTC, datetime
from types import SimpleNamespace
from typing import cast
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Index, Table
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateIndex

from app.core.database import get_db
from app.main import app
from app.models.media import Media
from app.models.treatment import Treatment
from app.schemas.treatment import TreatmentDetail, TreatmentListItem
from app.services import publishing
from tests.helpers import has_condition

PRIVATE_FIELDS = {"pending_changes", "lock_version", "deleted_at", "status"}


# ------------------------------------------------------------------------------
# 1. Public Response Schemas (Offline tests)
# ------------------------------------------------------------------------------


def make_row(**overrides):
    """A stand-in for a Treatment DB row, including internal fields that must not leak."""
    row = {
        "id": uuid.uuid4(),
        "slug": "ivf",
        "title": "IVF",
        "short_description": "In vitro fertilisation",
        "featured_media": None,
        "order": 1,
        "who_its_for": [{"title": "Blocked tubes", "text": "When tubes are blocked."}],
        "process_steps": [
            {"title": "Stimulation", "description": "Injections.", "duration": "10–12 days"},
            {"title": "Egg retrieval", "description": "A short procedure."},
        ],
        "body": {"type": "doc", "content": []},
        "meta_title": "IVF Treatment",
        "meta_description": "IVF at Matsalya",
        "published_at": datetime(2026, 1, 1, tzinfo=UTC),
        "updated_at": datetime(2026, 1, 2, tzinfo=UTC),
        # Internal fields
        "pending_changes": {"title": "Unpublished draft title"},
        "lock_version": 3,
        "deleted_at": None,
        "status": "published",
    }
    row.update(overrides)
    return SimpleNamespace(**row)


def test_detail_contains_all_expected_fields():
    data = TreatmentDetail.model_validate(make_row()).model_dump()

    assert set(data) == {
        "id",
        "slug",
        "title",
        "short_description",
        "category",
        "featured_media",
        "order",
        "who_its_for",
        "process_steps",
        "body",
        "meta_title",
        "meta_description",
        "published_at",
        "updated_at",
    }
    assert data["title"] == "IVF"  # the live title, not the draft in pending_changes


def test_list_item_has_last_update_for_the_sitemap():
    data = TreatmentListItem.model_validate(make_row()).model_dump()

    assert data["updated_at"] == datetime(2026, 1, 2, tzinfo=UTC)


def test_private_fields_never_in_output():
    row = make_row()
    for schema in (TreatmentListItem, TreatmentDetail):
        data = schema.model_validate(row).model_dump()
        assert PRIVATE_FIELDS.isdisjoint(data), schema.__name__


def test_null_json_lists_become_empty_lists():
    data = TreatmentDetail.model_validate(make_row(who_its_for=None, process_steps=None))

    assert data.who_its_for == []
    assert data.process_steps == []


def test_steps_keep_order_and_duration_is_optional():
    steps = TreatmentDetail.model_validate(make_row()).process_steps

    assert [s.title for s in steps] == ["Stimulation", "Egg retrieval"]
    assert steps[0].duration == "10–12 days"
    assert steps[1].duration is None


# ------------------------------------------------------------------------------
# 2. GET /api/v1/treatments (Mocked DB query and response shape)
# ------------------------------------------------------------------------------


def make_treatment(**overrides) -> Treatment:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "slug": "ivf",
        "title": "IVF",
        "short_description": "In vitro fertilisation",
        "order": 1,
        "status": "published",
        "featured_media": None,
        "created_at": now,
        "updated_at": now,
    }
    fields.update(overrides)
    return Treatment(**fields)


def make_media() -> Media:
    return Media(
        id=uuid.uuid4(),
        filename="ivf.jpg",
        url="https://cdn.example.com/media/ivf.jpg",
        key="media/2026/ivf.jpg",  # internal: must not reach the public
        kind="image",
        alt_text="Embryologist at work",
        mime_type="image/jpeg",
        size=12345,
        width=1200,
        height=800,
        uploaded_by=uuid.uuid4(),  # internal: must not reach the public
    )


@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.rows = []
    result = MagicMock()
    result.scalars.return_value.all.side_effect = lambda: db.rows  # list endpoint
    result.scalar_one_or_none.side_effect = lambda: db.rows[0] if db.rows else None  # detail
    db.execute.return_value = result
    db.scalar.return_value = None  # no removed treatment with the slug
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()  # runs even if the test fails


@pytest.fixture
def sent_query(mock_db):
    TestClient(app).get("/api/v1/treatments")
    return mock_db.execute.call_args.args[0]


def order_matches(stmt, *columns) -> bool:
    """True if the query sorts by exactly these table columns, in this order, ascending."""
    clauses = stmt._order_by_clauses
    return len(clauses) == len(columns) and all(
        c.compare(col) for c, col in zip(clauses, columns, strict=True)
    )


def preloads_featured_media(stmt) -> bool:
    """True if the query selectin-loads the image (lazy="raise" would fail without it)."""
    loads = [opt for load in stmt._with_options for opt in load.context]
    return any(
        opt.strategy == (("lazy", "selectin"),) and "Treatment.featured_media" in str(opt.path)
        for opt in loads
    )


def test_list_excludes_drafts(sent_query):
    assert has_condition(sent_query, Treatment.status == "published")


def test_list_excludes_soft_deleted(sent_query):
    assert has_condition(sent_query, Treatment.deleted_at.is_(None))


def test_list_sorted_by_order_then_title(sent_query):
    table = cast(Table, Treatment.__table__)
    cols = table.c
    assert order_matches(sent_query, cols.order, cols.title)


def test_list_preloads_featured_media(sent_query):
    assert preloads_featured_media(sent_query)


def test_list_response_shape(mock_db):
    client = TestClient(app)

    empty = client.get("/api/v1/treatments")
    assert empty.status_code == 200
    assert empty.json() == {"data": []}

    mock_db.rows = [make_treatment(slug="ivf"), make_treatment(slug="icsi", title="ICSI")]
    response = client.get("/api/v1/treatments")
    body = response.json()

    assert response.status_code == 200
    assert set(body) == {"data"}
    assert [t["slug"] for t in body["data"]] == ["ivf", "icsi"]


def test_list_image_exposes_only_public_fields(mock_db):
    mock_db.rows = [make_treatment(featured_media=make_media())]

    image = TestClient(app).get("/api/v1/treatments").json()["data"][0]["featured_media"]

    assert image == {
        "url": "https://cdn.example.com/media/ivf.jpg",
        "alt_text": "Embryologist at work",
        "width": 1200,
        "height": 800,
    }


def test_list_without_image_is_null(mock_db):
    mock_db.rows = [make_treatment(featured_media=None)]

    item = TestClient(app).get("/api/v1/treatments").json()["data"][0]

    assert item["featured_media"] is None


# ------------------------------------------------------------------------------
# 3. GET /api/v1/treatments/{slug} (Mocked DB query and response shape)
# ------------------------------------------------------------------------------

DETAIL_URL = "/api/v1/treatments/ivf"


@pytest.fixture
def sent_detail_query(mock_db):
    TestClient(app).get(DETAIL_URL)
    return mock_db.execute.call_args_list[0].args[0]  # the first lookup: the live treatment


def test_detail_excludes_drafts(sent_detail_query):
    assert has_condition(sent_detail_query, Treatment.status == "published")


def test_detail_excludes_soft_deleted(sent_detail_query):
    assert has_condition(sent_detail_query, Treatment.deleted_at.is_(None))


def test_detail_looks_up_slug_from_url(sent_detail_query):
    assert has_condition(sent_detail_query, Treatment.slug == "ivf")


def test_detail_preloads_featured_media(sent_detail_query):
    assert preloads_featured_media(sent_detail_query)


def test_detail_response_shape(mock_db):
    mock_db.rows = [make_treatment(who_its_for=[{"title": "Blocked tubes", "text": "..."}])]

    response = TestClient(app).get(DETAIL_URL)
    body = response.json()

    assert response.status_code == 200
    assert set(body) == {"data"}
    assert set(body["data"]) == set(TreatmentDetail.model_fields)
    assert body["data"]["who_its_for"] == [{"title": "Blocked tubes", "text": "..."}]


def test_detail_never_exposes_private_fields(mock_db):
    mock_db.rows = [make_treatment(pending_changes={"title": "Unpublished draft"}, lock_version=3)]

    data = TestClient(app).get(DETAIL_URL).json()["data"]

    assert PRIVATE_FIELDS.isdisjoint(data)
    assert data["title"] == "IVF"  # the live title, not the draft


def test_detail_unknown_slug_is_404(mock_db):
    # Drafts are filtered out by the query and have no redirect, so they reach this same path
    response = TestClient(app).get("/api/v1/treatments/does-not-exist")

    assert response.status_code == 404
    assert response.json() == {"detail": "Treatment not found"}


# Old and removed addresses
# ------------------------------------------------------------------------------


@pytest.fixture
def redirects(monkeypatch):
    """The stored redirects, old slug -> new slug. Tests add their own."""
    stored = {}

    async def get_slug_redirect(db, entity_type, old_slug):
        return stored.get(old_slug) if entity_type == "treatment" else None

    monkeypatch.setattr(publishing, "get_slug_redirect", get_slug_redirect)
    return stored


def get_once(slug):
    return TestClient(app).get(f"/api/v1/treatments/{slug}", follow_redirects=False)


def test_live_treatment_wins_over_an_old_redirect(mock_db, redirects):
    redirects["ivf"] = "ivf-care"  # 'ivf' was renamed, then a new treatment took the address
    mock_db.rows = [make_treatment()]

    response = get_once("ivf")

    assert response.status_code == 200 and response.json()["data"]["slug"] == "ivf"


def test_old_slug_redirects_permanently(mock_db, redirects):
    redirects["test-tube-baby"] = "ivf"

    response = get_once("test-tube-baby")

    assert response.status_code == 308
    assert response.headers["location"] == "/api/v1/treatments/ivf"


def test_removed_treatment_is_410(mock_db, redirects):
    mock_db.scalar.return_value = uuid.uuid4()  # a deleted treatment used this slug

    response = get_once("ivf")
    removed_query = mock_db.scalar.call_args.args[0]

    assert response.status_code == 410
    assert has_condition(removed_query, Treatment.slug == "ivf")
    assert has_condition(removed_query, Treatment.deleted_at.is_not(None))
    assert has_condition(removed_query, Treatment.status == "published")  # a deleted draft is 404


def test_old_slug_of_a_later_removed_treatment_ends_at_410(mock_db, redirects):
    redirects["test-tube-baby"] = "ivf"  # renamed to 'ivf', which was deleted later
    mock_db.scalar.return_value = uuid.uuid4()

    response = TestClient(app).get("/api/v1/treatments/test-tube-baby")  # follows the redirect

    assert [r.status_code for r in response.history] == [308]
    assert response.status_code == 410


# ------------------------------------------------------------------------------
# 4. Slug Uniqueness (Partial index that ignores soft-deleted rows)
# ------------------------------------------------------------------------------


def _slug_indexes() -> list[Index]:
    table = cast(Table, Treatment.__table__)
    return [ix for ix in table.indexes if [c.name for c in ix.columns] == ["slug"]]


def test_treatment_slug_has_one_unique_index():
    indexes = _slug_indexes()

    assert len(indexes) == 1
    assert indexes[0].unique is True


def test_treatment_slug_unique_index_ignores_soft_deleted_rows():
    (index,) = _slug_indexes()

    sql = str(CreateIndex(index).compile(dialect=postgresql.dialect()))

    assert sql == (
        "CREATE UNIQUE INDEX uq_treatments_slug_active ON treatments (slug) "
        "WHERE deleted_at IS NULL"
    )


def test_treatment_slug_column_is_not_fully_unique():
    # A plain unique=True would block reusing a soft-deleted treatment's slug
    table = cast(Table, Treatment.__table__)
    assert not table.c.slug.unique
