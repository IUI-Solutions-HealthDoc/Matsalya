"""Tests for SuccessStory: public list and detail endpoints, and slug unique index."""

import uuid
from datetime import UTC, date, datetime
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Index
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateIndex

from app.core.database import get_db
from app.main import app
from app.models.media import Media
from app.models.slug_redirect import SlugRedirect
from app.models.success_story import SuccessStory
from app.models.treatment import Treatment
from app.schemas.success_story import StoryDetail
from tests.helpers import has_condition

PRIVATE_FIELDS = {
    "consent_obtained",
    "consent_date",
    "consent_note",
    "pending_changes",
    "lock_version",
    "deleted_at",
    "status",
    "treatment_id",
    "featured_media_id",
}

LIST_URL = "/api/v1/stories"
DETAIL_URL = "/api/v1/stories/priya-and-rahul"


def make_story(**overrides) -> SuccessStory:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "slug": "priya-and-rahul",
        "title": "Our IVF journey",
        "patient_names": "Priya & Rahul",
        "content": {"type": "doc", "content": []},
        "video_url": None,
        "is_featured": False,
        "status": "published",
        "published_at": now,
        "created_at": now,
        "updated_at": now,
        "featured_media": None,
        "treatment": None,
        # Internal fields
        "consent_obtained": True,
        "consent_date": date(2026, 1, 1),
        "consent_note": "Signed form on file, call recorded",
        "pending_changes": {"title": "Unpublished draft title"},
        "lock_version": 3,
    }
    fields.update(overrides)
    return SuccessStory(**fields)


def make_media() -> Media:
    return Media(
        id=uuid.uuid4(),
        filename="family.jpg",
        url="https://cdn.example.com/media/family.jpg",
        key="media/2026/family.jpg",  # internal: must not reach the public
        kind="image",
        alt_text="Parents holding their baby",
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
    db.treatments = []  # the list's filter: live treatments that have stories
    db.redirect_to = None  # the new slug of a renamed story (a SlugRedirect row)
    db.removed_id = None  # the id of a deleted story that had this slug

    def execute(stmt):
        result = MagicMock()
        entity = stmt.column_descriptions[0]["entity"]
        rows = db.treatments if entity is Treatment else db.rows
        result.scalars.return_value.all.side_effect = lambda: rows  # list endpoint
        if entity is SlugRedirect:
            row = SlugRedirect(new_slug=db.redirect_to) if db.redirect_to else None
            result.scalar_one_or_none.return_value = row
        else:
            result.scalar_one_or_none.side_effect = lambda: db.rows[0] if db.rows else None
        return result

    db.execute.side_effect = execute
    # The list's total count, or the "was this story deleted?" lookup
    db.scalar.side_effect = lambda stmt: len(db.rows) if "count" in str(stmt) else db.removed_id
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()  # runs even if the test fails


def sent_query(mock_db, url):
    TestClient(app).get(url)
    return mock_db.execute.call_args_list[0].args[0]  # the first query reads the stories


def preloads(stmt, attribute: str) -> bool:
    """True if the query selectin-loads this relationship (lazy="raise" would fail without it)."""
    loads = [opt for load in stmt._with_options for opt in load.context]
    return any(
        opt.strategy == (("lazy", "selectin"),) and attribute in str(opt.path) for opt in loads
    )


# ------------------------------------------------------------------------------
# 1. Both endpoints only ever read live, consented stories
# ------------------------------------------------------------------------------


@pytest.mark.parametrize("url", [LIST_URL, DETAIL_URL])
def test_query_excludes_drafts_deleted_and_unconsented(mock_db, url):
    stmt = sent_query(mock_db, url)

    assert has_condition(stmt, SuccessStory.status == "published")
    assert has_condition(stmt, SuccessStory.deleted_at.is_(None))
    assert has_condition(stmt, SuccessStory.consent_obtained.is_(True))


@pytest.mark.parametrize("url", [LIST_URL, DETAIL_URL])
def test_query_preloads_image_and_treatment(mock_db, url):
    stmt = sent_query(mock_db, url)

    assert preloads(stmt, "SuccessStory.featured_media")
    assert preloads(stmt, "SuccessStory.treatment")


# ------------------------------------------------------------------------------
# 2. GET /api/v1/stories
# ------------------------------------------------------------------------------


def test_list_featured_first_then_newest(mock_db):
    stmt = sent_query(mock_db, LIST_URL)
    clauses = stmt._order_by_clauses

    assert len(clauses) == 3
    assert clauses[0].compare(SuccessStory.is_featured.desc())
    assert clauses[1].compare(SuccessStory.published_at.desc().nulls_last())
    assert clauses[2].compare(SuccessStory.__table__.c.title)


def test_list_response_shape(mock_db):
    client = TestClient(app)

    empty = client.get(LIST_URL)
    assert empty.status_code == 200
    assert empty.json() == {
        "data": [],
        "meta": {"page": 1, "page_size": 9, "total": 0},
        "treatments": [],
    }

    mock_db.rows = [make_story(slug="a", is_featured=True), make_story(slug="b")]
    body = client.get(LIST_URL).json()

    assert set(body) == {"data", "meta", "treatments"}
    assert [s["slug"] for s in body["data"]] == ["a", "b"]
    assert body["data"][0]["is_featured"] is True
    assert body["meta"]["total"] == 2


def test_list_pages_nine_at_a_time_by_default(mock_db):
    stmt = sent_query(mock_db, LIST_URL)

    assert stmt._limit_clause.value == 9
    assert stmt._offset_clause.value == 0


def test_list_page_and_page_size(mock_db):
    client = TestClient(app)

    response = client.get(f"{LIST_URL}?page=3&page_size=3")  # e.g. the homepage asks for 3
    stmt = mock_db.execute.call_args_list[0].args[0]

    assert response.json()["meta"] == {"page": 3, "page_size": 3, "total": 0}
    assert stmt._limit_clause.value == 3
    assert stmt._offset_clause.value == 6


def test_list_count_uses_the_same_public_rules(mock_db):
    TestClient(app).get(LIST_URL)
    count = mock_db.scalar.call_args.args[0]

    assert has_condition(count, SuccessStory.status == "published")
    assert has_condition(count, SuccessStory.deleted_at.is_(None))
    assert has_condition(count, SuccessStory.consent_obtained.is_(True))


@pytest.mark.parametrize("query", ["page=0", "page_size=0", "page_size=51"])
def test_list_rejects_bad_paging(mock_db, query):
    assert TestClient(app).get(f"{LIST_URL}?{query}").status_code == 422


def test_list_never_exposes_private_fields(mock_db):
    mock_db.rows = [make_story()]

    item = TestClient(app).get(LIST_URL).json()["data"][0]

    assert PRIVATE_FIELDS.isdisjoint(item)
    assert "content" not in item  # cards don't need the full story text


def test_list_image_exposes_only_public_fields(mock_db):
    mock_db.rows = [make_story(featured_media=make_media())]

    image = TestClient(app).get(LIST_URL).json()["data"][0]["featured_media"]

    assert image == {
        "url": "https://cdn.example.com/media/family.jpg",
        "alt_text": "Parents holding their baby",
        "width": 1200,
        "height": 800,
    }


def make_treatment(**overrides) -> Treatment:
    fields = {"id": uuid.uuid4(), "slug": "ivf", "title": "IVF", "order": 1, "status": "published"}
    fields.update(overrides)
    return Treatment(**fields)


def paragraphs(*texts: str) -> dict:
    return {
        "type": "doc",
        "content": [{"type": "paragraph", "content": [{"type": "text", "text": t}]} for t in texts],
    }


def test_list_card_shows_its_treatment_and_opening_words(mock_db):
    mock_db.rows = [
        make_story(treatment=make_treatment(), content=paragraphs("We waited.", "Then hope."))
    ]

    item = TestClient(app).get(LIST_URL).json()["data"][0]

    assert item["treatment"] == {"slug": "ivf", "title": "IVF"}
    assert item["excerpt"] == "We waited. Then hope."


@pytest.mark.parametrize(
    "status, deleted_at",
    [("draft", None), ("published", datetime(2026, 1, 1, tzinfo=UTC))],
)
def test_list_card_hides_a_treatment_that_is_not_live(mock_db, status, deleted_at):
    mock_db.rows = [make_story(treatment=make_treatment(status=status, deleted_at=deleted_at))]

    item = TestClient(app).get(LIST_URL).json()["data"][0]

    assert item["treatment"] is None


def test_list_card_without_story_text_has_no_excerpt(mock_db):
    mock_db.rows = [make_story(content=None)]

    assert TestClient(app).get(LIST_URL).json()["data"][0]["excerpt"] is None


def test_list_offers_live_treatments_with_stories_as_filters(mock_db):
    mock_db.treatments = [make_treatment(), make_treatment(slug="icsi", title="ICSI")]

    body = TestClient(app).get(LIST_URL).json()
    filters = mock_db.execute.call_args_list[1].args[0]

    assert body["treatments"] == [
        {"slug": "ivf", "title": "IVF"},
        {"slug": "icsi", "title": "ICSI"},
    ]
    assert has_condition(filters, Treatment.status == "published")
    assert has_condition(filters, Treatment.deleted_at.is_(None))
    # only treatments that have a public story
    assert "success_stories.consent_obtained IS true" in str(filters)
    assert filters._order_by_clauses[0].compare(Treatment.__table__.c.order)


def test_list_filters_by_live_treatment_in_both_page_and_count(mock_db):
    TestClient(app).get(f"{LIST_URL}?treatment=IVF")
    stmt = mock_db.execute.call_args_list[0].args[0]
    count = mock_db.scalar.call_args.args[0]

    for query in (stmt, count):
        sql = str(query.compile(compile_kwargs={"literal_binds": True}))
        assert "success_stories.treatment_id IN (SELECT treatments.id" in sql
        assert "treatments.slug = 'ivf'" in sql  # normalised like story slugs
        assert "treatments.status = 'published'" in sql
        assert "treatments.deleted_at IS NULL" in sql


def test_list_without_treatment_filter_lists_all_stories(mock_db):
    stmt = sent_query(mock_db, LIST_URL)

    assert "treatment_id IN" not in str(stmt)


def test_list_rejects_overlong_treatment_filter(mock_db):
    assert TestClient(app).get(f"{LIST_URL}?treatment={'a' * 256}").status_code == 422


# ------------------------------------------------------------------------------
# 3. GET /api/v1/stories/{slug}
# ------------------------------------------------------------------------------


def test_detail_looks_up_slug_from_url(mock_db):
    stmt = sent_query(mock_db, DETAIL_URL)

    assert has_condition(stmt, SuccessStory.slug == "priya-and-rahul")


def test_detail_response_shape(mock_db):
    treatment = Treatment(id=uuid.uuid4(), slug="ivf", title="IVF", order=1, status="published")
    mock_db.rows = [make_story(treatment=treatment, video_url="https://youtu.be/abc")]

    response = TestClient(app).get(DETAIL_URL)
    data = response.json()["data"]

    assert response.status_code == 200
    assert set(data) == set(StoryDetail.model_fields)
    assert data["treatment"] == {"slug": "ivf", "title": "IVF"}
    assert data["video_url"] == "https://youtu.be/abc"


def test_detail_never_exposes_private_fields(mock_db):
    mock_db.rows = [make_story()]

    data = TestClient(app).get(DETAIL_URL).json()["data"]

    assert PRIVATE_FIELDS.isdisjoint(data)
    assert data["title"] == "Our IVF journey"  # the live title, not the draft


@pytest.mark.parametrize(
    "status, deleted_at",
    [("draft", None), ("published", datetime(2026, 1, 1, tzinfo=UTC))],
)
def test_detail_hides_link_to_treatment_that_is_not_live(mock_db, status, deleted_at):
    treatment = Treatment(
        id=uuid.uuid4(), slug="ivf", title="IVF", order=1, status=status, deleted_at=deleted_at
    )
    mock_db.rows = [make_story(treatment=treatment)]

    data = TestClient(app).get(DETAIL_URL).json()["data"]

    assert data["treatment"] is None


def test_detail_without_treatment_is_null(mock_db):
    mock_db.rows = [make_story(treatment=None)]

    data = TestClient(app).get(DETAIL_URL).json()["data"]

    assert data["treatment"] is None


def test_detail_unknown_slug_is_404(mock_db):
    # Drafts, deleted and unconsented rows are filtered by the query, so they reach this path
    response = TestClient(app).get("/api/v1/stories/does-not-exist")

    assert response.status_code == 404
    assert response.json() == {"detail": "Story not found"}


def test_detail_renamed_story_redirects_to_its_new_address(mock_db):
    mock_db.redirect_to = "priya-and-rahul-2026"

    response = TestClient(app).get(DETAIL_URL, follow_redirects=False)

    assert response.status_code == 307
    assert response.headers["location"] == "/api/v1/stories/priya-and-rahul-2026"


def test_detail_deleted_story_is_gone(mock_db):
    # The website sends visitors of a removed story to the stories list
    mock_db.removed_id = uuid.uuid4()

    response = TestClient(app).get(DETAIL_URL)

    assert response.status_code == 410


def test_removed_lookup_only_counts_stories_that_were_live(mock_db):
    mock_db.removed_id = uuid.uuid4()
    TestClient(app).get(DETAIL_URL)

    stmt = mock_db.scalar.call_args.args[0]
    assert has_condition(stmt, SuccessStory.slug == "priya-and-rahul")
    assert has_condition(stmt, SuccessStory.deleted_at.is_not(None))
    assert has_condition(stmt, SuccessStory.published_at.is_not(None))  # drafts never had a page


def test_detail_slug_is_normalised(mock_db):
    stmt = sent_query(mock_db, "/api/v1/stories/Priya-And-Rahul")

    assert has_condition(stmt, SuccessStory.slug == "priya-and-rahul")


# ------------------------------------------------------------------------------
# 4. Slug Uniqueness (Partial index that ignores soft-deleted rows)
# ------------------------------------------------------------------------------


def _slug_indexes() -> list[Index]:
    return [ix for ix in SuccessStory.__table__.indexes if [c.name for c in ix.columns] == ["slug"]]


def test_story_slug_has_one_unique_index():
    indexes = _slug_indexes()

    assert len(indexes) == 1
    assert indexes[0].unique is True


def test_story_slug_unique_index_ignores_soft_deleted_rows():
    (index,) = _slug_indexes()

    sql = str(CreateIndex(index).compile(dialect=postgresql.dialect()))

    assert sql == (
        "CREATE UNIQUE INDEX uq_success_stories_slug_active ON success_stories (slug) "
        "WHERE deleted_at IS NULL"
    )


def test_story_slug_column_is_not_fully_unique():
    # A plain unique=True would block reusing a soft-deleted story's slug
    assert not SuccessStory.__table__.c.slug.unique
