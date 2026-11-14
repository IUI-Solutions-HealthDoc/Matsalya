"""Tests for FAQ: model, migration, public GET /faqs and the admin endpoints (mocked DB)."""

import importlib.util
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import cast
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql

from app.core.database import get_db
from app.main import app
from app.models.faq import FAQ
from app.models.treatment import Treatment
from app.schemas.faq import FAQAdmin
from app.services import revalidation
from tests.helpers import has_condition

URL = "/api/v1/faqs"
REAL_REVALIDATE = revalidation.revalidate  # kept before the `refreshed` fixture replaces it
COLS = cast(sa.Table, FAQ.__table__).c
MIGRATION = Path(__file__).parents[1] / "migrations/versions/b7e3f1a92c4d_create_faqs_table.py"


def make_faq(**overrides) -> FAQ:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "question": "How long does IVF take?",
        "answer": "One cycle usually takes four to six weeks.",
        "category": "process",
        "treatment_id": None,
        "order": 1,
        "status": "published",
        "created_at": now,
        "updated_at": now,
    }
    fields.update(overrides)
    return FAQ(**fields)


def fill_db_defaults(obj) -> None:
    """Stands in for refresh(): fills the values Postgres would generate."""
    now = datetime.now(UTC)
    obj.id = obj.id or uuid.uuid4()
    obj.created_at = obj.created_at or now
    obj.updated_at = obj.updated_at or now


@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.add = MagicMock()  # Session.add is not async
    db.rows = []
    result = MagicMock()
    result.scalars.return_value.all.side_effect = lambda: db.rows
    result.scalar_one.side_effect = lambda: len(db.rows)  # the admin list's count query
    db.execute.return_value = result
    db.scalar.return_value = make_faq()  # single-row lookups (FAQ by id, treatment check)
    db.refresh.side_effect = fill_db_defaults
    db.scalars.return_value = MagicMock()  # treatment slugs for cache tags; .all() isn't async
    db.scalars.return_value.all.return_value = []
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def refreshed(monkeypatch):
    """Records the cache tags each request sends to the website, instead of calling it."""
    calls: list[list[str]] = []

    async def record(tags):
        calls.append(list(tags))

    monkeypatch.setattr(revalidation, "revalidate", record)
    return calls


def sent_query(mock_db, url=URL):
    TestClient(app).get(url)
    return mock_db.execute.call_args.args[0]


# ------------------------------------------------------------------------------
# 1. Model and migration
# ------------------------------------------------------------------------------


def test_faq_has_no_draft_columns():
    assert {"pending_changes", "lock_version"}.isdisjoint(COLS.keys())


def test_faq_treatment_link_is_optional_and_restricted():
    (fk,) = COLS.treatment_id.foreign_keys

    assert COLS.treatment_id.nullable and COLS.treatment_id.index
    assert fk.target_fullname == "treatments.id"
    assert fk.ondelete == "RESTRICT"


def test_faq_defaults():
    assert COLS.category.default.arg == "general"
    assert COLS.status.default.arg == "draft"
    assert COLS.order.default.arg == 0


def test_migration_matches_model(monkeypatch):
    spec = importlib.util.spec_from_file_location("faqs_migration", MIGRATION)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    fake_op = MagicMock()
    monkeypatch.setattr(migration, "op", fake_op)

    migration.upgrade()  # records the calls instead of touching a database

    name, *items = fake_op.create_table.call_args.args
    columns = {i.name: i for i in items if isinstance(i, sa.Column)}
    (fk,) = [i for i in items if isinstance(i, sa.ForeignKeyConstraint)]
    indexed = {call.args[2][0] for call in fake_op.create_index.call_args_list}

    def sql_type(col):
        return str(col.type.compile(dialect=postgresql.dialect()))

    assert name == "faqs"
    assert set(columns) == set(COLS.keys())
    for col in COLS:
        assert sql_type(columns[col.name]) == sql_type(col), col.name
        assert columns[col.name].nullable == col.nullable, col.name
    assert fk.ondelete == "RESTRICT"
    assert indexed == {col.name for col in COLS if col.index}


# ------------------------------------------------------------------------------
# 2. Public GET /api/v1/faqs (mocked DB can't filter or sort, so inspect the query)
# ------------------------------------------------------------------------------


def test_public_excludes_drafts(mock_db):
    assert has_condition(sent_query(mock_db), FAQ.status == "published")


def test_public_excludes_soft_deleted(mock_db):
    assert has_condition(sent_query(mock_db), FAQ.deleted_at.is_(None))


def test_public_default_is_global_faqs_only(mock_db):
    assert has_condition(sent_query(mock_db), FAQ.treatment_id.is_(None))


def test_public_treatment_filter_needs_a_live_treatment(mock_db):
    query = sent_query(mock_db, f"{URL}?treatment=ivf")

    assert has_condition(query, Treatment.slug == "ivf")
    assert has_condition(query, Treatment.status == "published")
    assert has_condition(query, Treatment.deleted_at.is_(None))
    assert not has_condition(query, FAQ.treatment_id.is_(None))


def test_public_sorted_by_category_then_order(mock_db):
    clauses = sent_query(mock_db)._order_by_clauses

    assert len(clauses) == 2
    assert clauses[0].compare(COLS.category) and clauses[1].compare(COLS.order)


def test_public_response_has_only_public_fields(mock_db):
    mock_db.rows = [make_faq()]

    body = TestClient(app).get(URL).json()

    assert set(body) == {"data"}
    assert set(body["data"][0]) == {"id", "question", "answer", "category", "order"}


# ------------------------------------------------------------------------------
# 3. Admin endpoints
# ------------------------------------------------------------------------------


def test_admin_list_includes_drafts_and_is_paginated(mock_db):
    mock_db.rows = [make_faq(status="draft"), make_faq(status="published")]

    response = TestClient(app).get(f"{URL}/all")
    body = response.json()
    query = mock_db.execute.call_args.args[0]  # the page query (the count query runs first)

    assert response.status_code == 200
    assert [f["status"] for f in body["data"]] == ["draft", "published"]
    assert body["meta"] == {"page": 1, "page_size": 50, "total": 2}
    assert has_condition(query, FAQ.deleted_at.is_(None))
    assert not has_condition(query, FAQ.status == "published")


def test_admin_create_saves_a_draft(mock_db):
    payload = {"question": "Is IVF painful?", "answer": "Most people feel mild discomfort."}

    response = TestClient(app).post(URL, json=payload)
    saved = mock_db.add.call_args.args[0]

    assert response.status_code == 201
    assert set(response.json()["data"]) == set(FAQAdmin.model_fields)
    assert saved.status == "draft"
    assert saved.category == "general"
    mock_db.commit.assert_awaited_once()


@pytest.mark.parametrize(
    "bad_field",
    [
        {"question": "   "},  # blank after trimming
        {"answer": "x" * 5001},  # too long
        {"category": "Not Valid"},  # must be lowercase-with-hyphens
    ],
)
def test_admin_create_rejects_invalid_input(mock_db, bad_field):
    payload = {"question": "Q?", "answer": "A.", **bad_field}

    response = TestClient(app).post(URL, json=payload)

    assert response.status_code == 422
    mock_db.add.assert_not_called()


def test_admin_create_rejects_unknown_treatment(mock_db):
    mock_db.scalar.return_value = None  # no live treatment with that id
    payload = {"question": "Q?", "answer": "A.", "treatment_id": str(uuid.uuid4())}

    response = TestClient(app).post(URL, json=payload)

    assert response.status_code == 422
    mock_db.add.assert_not_called()


def test_admin_update_changes_only_sent_fields(mock_db):
    faq = make_faq(question="Old question?", answer="Old answer.")
    mock_db.scalar.return_value = faq
    client = TestClient(app)

    response = client.patch(f"{URL}/{faq.id}", json={"question": "New question?"})

    assert response.status_code == 200
    assert faq.question == "New question?"
    assert faq.answer == "Old answer."
    # A required field can't be emptied with null
    assert client.patch(f"{URL}/{faq.id}", json={"answer": None}).status_code == 422


def test_admin_publish(mock_db):
    faq = make_faq(status="draft")
    mock_db.scalar.return_value = faq

    response = TestClient(app).post(f"{URL}/{faq.id}/publish")

    assert response.status_code == 200
    assert response.json()["data"]["status"] == "published"


def test_admin_delete_is_soft(mock_db):
    faq = make_faq()
    mock_db.scalar.return_value = faq

    response = TestClient(app).delete(f"{URL}/{faq.id}")

    assert response.status_code == 204
    assert response.content == b""
    assert faq.deleted_at is not None
    mock_db.delete.assert_not_called()  # the row stays in the table


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("patch", "", {"question": "Q?"}),
        ("post", "/publish", None),
        ("delete", "", None),
    ],
)
def test_admin_unknown_or_deleted_faq_is_404(mock_db, method, path, body):
    mock_db.scalar.return_value = None

    response = TestClient(app).request(method, f"{URL}/{uuid.uuid4()}{path}", json=body)
    lookup = mock_db.scalar.call_args.args[0]

    assert response.status_code == 404
    assert response.json() == {"detail": "FAQ not found"}
    assert has_condition(lookup, FAQ.deleted_at.is_(None))  # deleted FAQs count as missing


# ------------------------------------------------------------------------------
# 4. Instant updates: which cache tags each change refreshes
# ------------------------------------------------------------------------------


def test_publish_refreshes_faqs_page_and_treatment_page(mock_db, refreshed):
    faq = make_faq(status="draft", treatment_id=uuid.uuid4())
    mock_db.scalar.return_value = faq
    mock_db.scalars.return_value.all.return_value = ["ivf"]

    response = TestClient(app).post(f"{URL}/{faq.id}/publish")

    assert response.status_code == 200
    assert refreshed == [["faqs", "treatment:ivf"]]


def test_moving_a_published_faq_refreshes_old_and_new_treatment(mock_db, refreshed):
    faq = make_faq(treatment_id=uuid.uuid4())  # published, shown on IVF
    mock_db.scalar.return_value = faq
    mock_db.scalars.return_value.all.return_value = ["ivf", "icsi"]

    TestClient(app).patch(f"{URL}/{faq.id}", json={"treatment_id": str(uuid.uuid4())})

    assert refreshed == [["faqs", "treatment:ivf", "treatment:icsi"]]


def test_editing_a_draft_refreshes_nothing(mock_db, refreshed):
    faq = make_faq(status="draft")
    mock_db.scalar.return_value = faq

    TestClient(app).patch(f"{URL}/{faq.id}", json={"question": "New?"})

    assert refreshed == []


@pytest.mark.parametrize(("status", "expected"), [("published", [["faqs"]]), ("draft", [])])
def test_delete_refreshes_only_if_it_was_public(mock_db, refreshed, status, expected):
    faq = make_faq(status=status)
    mock_db.scalar.return_value = faq

    TestClient(app).delete(f"{URL}/{faq.id}")

    assert refreshed == expected


def test_create_refreshes_nothing(mock_db, refreshed):
    TestClient(app).post(URL, json={"question": "Q?", "answer": "A."})

    assert refreshed == []


def test_change_is_saved_even_if_the_website_cannot_be_reached(mock_db, monkeypatch):
    def refuse(request):
        raise httpx.ConnectError("connection refused", request=request)

    real_client = httpx.AsyncClient
    monkeypatch.setattr(revalidation, "revalidate", REAL_REVALIDATE)
    monkeypatch.setattr(
        revalidation.httpx,
        "AsyncClient",
        lambda **kwargs: real_client(transport=httpx.MockTransport(refuse), **kwargs),
    )
    faq = make_faq(status="draft")
    mock_db.scalar.return_value = faq

    response = TestClient(app).post(f"{URL}/{faq.id}/publish")

    assert response.status_code == 200
    mock_db.commit.assert_awaited_once()


# ------------------------------------------------------------------------------
# 5. POST /api/v1/faqs/reorder
# ------------------------------------------------------------------------------


def reorder(ids):
    return TestClient(app).post(f"{URL}/reorder", json={"ids": [str(i) for i in ids]})


def test_reorder_sets_order_in_the_given_sequence(mock_db, refreshed):
    first, second, third = (make_faq(order=n) for n in (5, 6, 7))
    mock_db.rows = [first, second, third]
    mock_db.scalar.return_value = 3  # every FAQ in the group was sent

    response = reorder([third.id, first.id, second.id])

    assert response.status_code == 200
    assert [f["id"] for f in response.json()["data"]] == [
        str(third.id),
        str(first.id),
        str(second.id),
    ]
    assert (third.order, first.order, second.order) == (0, 1, 2)
    mock_db.commit.assert_awaited_once()
    assert refreshed == [["faqs"]]  # the group has published FAQs


@pytest.mark.parametrize(
    "other",
    [
        {"category": "costs"},  # different category
        {"treatment_id": uuid.uuid4()},  # different "Shown on"
    ],
)
def test_reorder_rejects_mixed_groups(mock_db, other):
    mock_db.rows = [make_faq(), make_faq(**other)]

    response = reorder([f.id for f in mock_db.rows])

    assert response.status_code == 422
    mock_db.commit.assert_not_awaited()


def test_reorder_unknown_or_deleted_faq_is_404(mock_db):
    known = make_faq()
    mock_db.rows = [known]  # the second id isn't a live FAQ

    response = reorder([known.id, uuid.uuid4()])
    lookup = mock_db.execute.call_args.args[0]

    assert response.status_code == 404
    assert has_condition(lookup, FAQ.deleted_at.is_(None))


@pytest.mark.parametrize("ids", [[], "repeat"])
def test_reorder_rejects_empty_or_repeated_ids(mock_db, ids):
    same = uuid.uuid4()
    response = reorder([same, same] if ids == "repeat" else ids)

    assert response.status_code == 422
    mock_db.execute.assert_not_awaited()


def test_reorder_needs_every_faq_in_the_group(mock_db):
    mock_db.rows = [make_faq(), make_faq()]
    mock_db.scalar.return_value = 3  # the group has one more FAQ than was sent

    response = reorder([f.id for f in mock_db.rows])

    assert response.status_code == 422
    assert response.json()["detail"] == "Send every FAQ in the group, in the new order"
    mock_db.commit.assert_not_awaited()


def test_reordering_drafts_only_refreshes_nothing(mock_db, refreshed):
    mock_db.rows = [make_faq(status="draft"), make_faq(status="draft")]
    mock_db.scalar.return_value = 2

    assert reorder([f.id for f in mock_db.rows]).status_code == 200
    assert refreshed == []


def test_reorder_route_is_not_mistaken_for_an_faq_id(mock_db):
    response = TestClient(app).post(f"{URL}/reorder", json={})

    # The reorder schema answered (missing "ids"), not a /{faq_id} route
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "ids"]
