"""Tests for FAQ: models, migrations, public GET /faqs and the admin endpoints (mocked DB)."""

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

from app.core.auth import get_current_user
from app.core.database import get_db
from app.main import app
from app.models.faq import FAQ
from app.models.faq_placement import FAQPlacement
from app.models.treatment import Treatment
from app.schemas.faq import FAQAdmin
from app.services import revalidation
from tests.helpers import has_condition, log_in, record_refreshes

URL = "/api/v1/faqs"
REAL_REVALIDATE = revalidation.revalidate  # kept before the `refreshed` fixture replaces it
COLS = cast(sa.Table, FAQ.__table__).c
PLACEMENT = cast(sa.Table, FAQPlacement.__table__)
VERSIONS = Path(__file__).parents[1] / "migrations/versions"
IVF, ICSI = uuid.uuid4(), uuid.uuid4()


def make_faq(pages=("faqs",), **overrides) -> FAQ:
    """pages: treatment ids and/or "faqs" / "second-opinion"."""
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "question": "How long does IVF take?",
        "answer": "One cycle usually takes four to six weeks.",
        "category": "process",
        "status": "published",
        "created_at": now,
        "updated_at": now,
        "placements": [FAQPlacement.on(p, i) for i, p in enumerate(pages)],
    }
    fields.update(overrides)
    return FAQ(**fields)


def fill_db_defaults(obj) -> None:
    """Stands in for refresh(): fills the values Postgres would generate."""
    now = datetime.now(UTC)
    obj.id = obj.id or uuid.uuid4()
    obj.created_at = obj.created_at or now
    obj.updated_at = obj.updated_at or now


def selects(stmt, column) -> bool:
    return stmt.column_descriptions[0]["expr"] is column


def treatment_ids_in(stmt) -> set:
    """The ids in a `Treatment.id.in_(...)` filter."""
    return set(stmt.whereclause.right.value)


@pytest.fixture
def mock_db():
    """A fake session. Set .faq, .number, .rows, .live_treatments and .slugs per test."""
    db = AsyncMock()
    db.add = MagicMock()  # Session.add is not async
    db.faq, db.number, db.rows, db.live_treatments, db.slugs = make_faq(), 0, [], [], []

    def execute(stmt):
        result = MagicMock()
        result.all.return_value = db.rows
        result.scalars.return_value.all.return_value = db.rows
        result.scalar_one.return_value = len(db.rows)  # the admin list's count query
        return result

    def scalars(stmt):  # treatment ids (do they exist?) or slugs (cache tags)
        found = db.slugs if selects(stmt, Treatment.slug) else db.live_treatments
        return MagicMock(all=MagicMock(return_value=found))

    db.execute.side_effect = execute
    db.scalars.side_effect = scalars
    # One FAQ by id, or a number (next position on a page, group size)
    db.scalar.side_effect = lambda stmt: db.faq if selects(stmt, FAQ) else db.number
    db.refresh.side_effect = fill_db_defaults
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def admin_logged_in():
    """Every test runs as a logged-in admin unless it says otherwise."""
    log_in("admin")
    yield
    app.dependency_overrides.pop(get_current_user, None)


@pytest.fixture(autouse=True)
def refreshed(monkeypatch):
    return record_refreshes(monkeypatch)


def pages_of(faq) -> set:
    return {p.key for p in faq.placements}


def load_migration(name):
    spec = importlib.util.spec_from_file_location(name, VERSIONS / f"{name}.py")
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    return migration


# ------------------------------------------------------------------------------
# 1. Models and migrations
# ------------------------------------------------------------------------------


def test_faq_has_no_draft_columns_and_no_page_columns():
    # Pages and positions live in faq_placements
    assert {"pending_changes", "lock_version", "treatment_id", "order"}.isdisjoint(COLS.keys())


def test_faq_defaults():
    assert COLS.category.default.arg == "general"
    assert COLS.status.default.arg == "draft"


def test_placement_links_and_one_row_per_page():
    fks = {fk.parent.name: fk for fk in PLACEMENT.foreign_keys}
    unique = {i.name: i for i in PLACEMENT.indexes if i.unique}

    assert fks["faq_id"].ondelete == "CASCADE"
    assert fks["treatment_id"].ondelete == "RESTRICT"
    assert PLACEMENT.c.treatment_id.nullable and PLACEMENT.c.treatment_id.index
    where = {name: str(i.dialect_options["postgresql"]["where"]) for name, i in unique.items()}
    assert where == {
        "uq_faq_placements_treatment": "treatment_id IS NOT NULL",
        "uq_faq_placements_page": "treatment_id IS NULL",  # once per FAQs / Second Opinion page
    }
    assert [c.name for c in unique["uq_faq_placements_page"].columns] == ["faq_id", "page"]


def sql_type(col):
    return str(col.type.compile(dialect=postgresql.dialect()))


def test_create_migration_matches_model_plus_moved_columns(monkeypatch):
    migration = load_migration("b7e3f1a92c4d_create_faqs_table")
    fake_op = MagicMock()
    monkeypatch.setattr(migration, "op", fake_op)

    migration.upgrade()  # records the calls instead of touching a database

    name, *items = fake_op.create_table.call_args.args
    columns = {i.name: i for i in items if isinstance(i, sa.Column)}
    assert name == "faqs"
    assert set(columns) == set(COLS.keys()) | {"treatment_id", "order"}  # moved out later
    for col in COLS:
        assert sql_type(columns[col.name]) == sql_type(col), col.name
        assert columns[col.name].nullable == col.nullable, col.name


def test_placements_migration_matches_model_and_moves_data(monkeypatch):
    migration = load_migration("4f2a9c7d1e63_faq_placements")
    fake_op = MagicMock()
    monkeypatch.setattr(migration, "op", fake_op)

    migration.upgrade()

    name, *items = fake_op.create_table.call_args.args
    columns = {i.name: i for i in items if isinstance(i, sa.Column)}
    unique = {c.args[0] for c in fake_op.create_index.call_args_list if c.kwargs.get("unique")}
    (copy_sql,) = [c.args[0] for c in fake_op.execute.call_args_list]
    dropped = {c.args[1] for c in fake_op.drop_column.call_args_list}

    assert name == "faq_placements"
    assert set(columns) == set(PLACEMENT.c.keys()) - {"page"}  # page was added later
    for col in (c for c in PLACEMENT.c if c.name != "page"):
        assert sql_type(columns[col.name]) == sql_type(col), col.name
        assert columns[col.name].nullable == col.nullable, col.name
    assert unique == {"uq_faq_placements_treatment", "uq_faq_placements_faqs_page"}
    assert "INSERT INTO faq_placements" in copy_sql and "FROM faqs" in copy_sql
    assert dropped == {"treatment_id", "order"}


# ------------------------------------------------------------------------------
# 2. Public GET /api/v1/faqs (mocked DB can't filter or sort, so inspect the query)
# ------------------------------------------------------------------------------


def sent_query(mock_db, url=URL):
    TestClient(app).get(url)
    return mock_db.execute.call_args_list[0].args[0]


def test_public_excludes_drafts_and_soft_deleted(mock_db):
    query = sent_query(mock_db)

    assert has_condition(query, FAQ.status == "published")
    assert has_condition(query, FAQ.deleted_at.is_(None))


def test_public_default_is_the_faqs_page(mock_db):
    assert has_condition(sent_query(mock_db), FAQPlacement.page == "faqs")


def test_public_treatment_filter_needs_a_live_treatment(mock_db):
    query = sent_query(mock_db, f"{URL}?treatment=ivf")

    assert has_condition(query, Treatment.slug == "ivf")
    assert has_condition(query, Treatment.status == "published")
    assert has_condition(query, Treatment.deleted_at.is_(None))
    assert not has_condition(query, FAQPlacement.page == "faqs")


def test_public_faqs_page_sorted_by_category_then_order(mock_db):
    clauses = sent_query(mock_db)._order_by_clauses  # the FAQs page has topic tabs

    assert len(clauses) == 2
    assert clauses[0].compare(COLS.category)
    assert clauses[1].compare(PLACEMENT.c.order)


@pytest.mark.parametrize("query", ["treatment=ivf", "page=second-opinion"])
def test_public_one_list_pages_follow_the_admins_order_only(mock_db, query):
    clauses = sent_query(mock_db, f"{URL}?{query}")._order_by_clauses

    # No topics on these pages: a "process" FAQ may come before a "general" one
    assert len(clauses) == 1 and clauses[0].compare(PLACEMENT.c.order)


def test_public_response_has_only_public_fields(mock_db):
    mock_db.rows = [(make_faq(), 3)]

    body = TestClient(app).get(URL).json()

    assert set(body) == {"data"}
    item = body["data"][0]
    assert set(item) == {"id", "question", "answer", "category", "order", "in_schema"}
    assert item["order"] == 3  # the position on this page


def in_schema_on(mock_db, slug, faq, live):
    """GET one treatment page; `live` = {treatment id: slug} for published treatments."""
    rows, slugs = MagicMock(), MagicMock()
    rows.all.return_value = [(faq, 0)]
    slugs.all.return_value = list(live.items())
    mock_db.execute.side_effect = [rows, slugs]
    return TestClient(app).get(f"{URL}?treatment={slug}").json()["data"][0]["in_schema"]


def test_json_ld_goes_on_the_faqs_page_when_ticked(mock_db):
    assert TestClient(app).get(URL).status_code == 200  # FAQs page: always in_schema
    faq = make_faq(pages=("faqs", IVF))

    assert in_schema_on(mock_db, "ivf", faq, {IVF: "ivf"}) is False


def test_json_ld_otherwise_goes_on_the_first_published_treatment_a_to_z(mock_db):
    faq = make_faq(pages=(IVF, ICSI))
    live = {IVF: "ivf", ICSI: "icsi"}

    assert in_schema_on(mock_db, "icsi", faq, live) is True
    assert in_schema_on(mock_db, "ivf", faq, live) is False


def test_json_ld_skips_draft_treatments(mock_db):
    faq = make_faq(pages=(IVF, ICSI))

    # ICSI is a draft, so IVF is the first published treatment page
    assert in_schema_on(mock_db, "ivf", faq, {IVF: "ivf"}) is True


# ------------------------------------------------------------------------------
# 3. Admin endpoints
# ------------------------------------------------------------------------------


def test_admin_list_includes_drafts_and_every_page(mock_db):
    mock_db.rows = [make_faq(status="draft"), make_faq(pages=("faqs", IVF))]

    response = TestClient(app).get(f"{URL}/all")
    body = response.json()
    query = mock_db.execute.call_args.args[0]  # the page query (the count query runs first)

    assert response.status_code == 200
    assert [f["status"] for f in body["data"]] == ["draft", "published"]
    assert body["data"][1]["placements"] == [
        {"page": "faqs", "treatment_id": None, "order": 0},
        {"page": "treatment", "treatment_id": str(IVF), "order": 1},
    ]
    assert body["meta"] == {"page": 1, "page_size": 50, "total": 2}
    assert has_condition(query, FAQ.deleted_at.is_(None))
    assert not has_condition(query, FAQ.status == "published")


def test_admin_create_saves_a_draft_on_its_pages(mock_db):
    mock_db.live_treatments = [IVF]
    mock_db.number = 4  # IVF's page already has FAQs at 0..3
    payload = {
        "question": "Is IVF painful?",
        "answer": "Mild discomfort.",
        "treatment_ids": [str(IVF)],
    }

    response = TestClient(app).post(URL, json={**payload, "on_faqs_page": True})
    saved = mock_db.add.call_args.args[0]

    assert response.status_code == 201
    assert set(response.json()["data"]) == set(FAQAdmin.model_fields)
    assert saved.status == "draft" and saved.category == "general"
    assert pages_of(saved) == {"faqs", IVF}
    assert {p.order for p in saved.placements} == {4}  # last on each page
    mock_db.commit.assert_awaited_once()


@pytest.mark.parametrize(
    "bad_field",
    [
        {"question": "   "},  # blank after trimming
        {"answer": "x" * 5001},  # too long
        {"category": "Not Valid"},  # must be lowercase-with-hyphens
        {"on_faqs_page": False},  # no page ticked
        {"on_faqs_page": False, "treatment_ids": [str(uuid.uuid4())]},  # unknown treatment
    ],
)
def test_admin_create_rejects_invalid_input(mock_db, bad_field):
    payload = {"question": "Q?", "answer": "A.", "on_faqs_page": True, **bad_field}

    response = TestClient(app).post(URL, json=payload)

    assert response.status_code == 422
    mock_db.add.assert_not_called()


def test_admin_update_changes_only_sent_fields(mock_db):
    faq = make_faq(pages=(IVF,), question="Old question?", answer="Old answer.")
    mock_db.faq = faq
    mock_db.live_treatments = [IVF]
    client = TestClient(app)

    response = client.patch(f"{URL}/{faq.id}", json={"question": "New question?"})

    assert response.status_code == 200
    assert faq.question == "New question?" and faq.answer == "Old answer."
    assert pages_of(faq) == {IVF}  # pages not sent, so unchanged
    # A required field can't be emptied with null
    assert client.patch(f"{URL}/{faq.id}", json={"answer": None}).status_code == 422


def test_admin_update_ticks_and_unticks_pages(mock_db):
    faq = make_faq(pages=("faqs", IVF))
    mock_db.faq = faq
    mock_db.live_treatments = [ICSI]

    payload = {"on_faqs_page": False, "treatment_ids": [str(ICSI)]}
    TestClient(app).patch(f"{URL}/{faq.id}", json=payload)

    assert pages_of(faq) == {ICSI}


def test_admin_update_needs_at_least_one_page(mock_db):
    mock_db.faq = make_faq(pages=("faqs",))

    response = TestClient(app).patch(f"{URL}/{mock_db.faq.id}", json={"on_faqs_page": False})

    assert response.status_code == 422
    mock_db.commit.assert_not_awaited()


def test_admin_publish(mock_db):
    mock_db.faq = make_faq(status="draft")

    response = TestClient(app).post(f"{URL}/{mock_db.faq.id}/publish")

    assert response.status_code == 200
    assert response.json()["data"]["status"] == "published"


def test_admin_delete_is_soft(mock_db):
    faq = mock_db.faq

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
    mock_db.faq = None

    response = TestClient(app).request(method, f"{URL}/{uuid.uuid4()}{path}", json=body)
    lookup = mock_db.scalar.call_args.args[0]

    assert response.status_code == 404
    assert response.json() == {"detail": "FAQ not found"}
    assert has_condition(lookup, FAQ.deleted_at.is_(None))  # deleted FAQs count as missing


# ------------------------------------------------------------------------------
# 4. Instant updates: which cache tags each change refreshes
# ------------------------------------------------------------------------------


def test_publish_refreshes_every_page_it_is_on(mock_db, refreshed):
    mock_db.faq = make_faq(status="draft", pages=(IVF, ICSI))
    mock_db.slugs = ["ivf", "icsi"]

    TestClient(app).post(f"{URL}/{mock_db.faq.id}/publish")

    assert refreshed == [["faqs", "treatment:ivf", "treatment:icsi"]]
    assert treatment_ids_in(mock_db.scalars.call_args.args[0]) == {IVF, ICSI}


def test_moving_a_published_faq_refreshes_old_and_new_pages(mock_db, refreshed):
    mock_db.faq = make_faq(pages=(IVF,))
    mock_db.live_treatments = [ICSI]

    TestClient(app).patch(f"{URL}/{mock_db.faq.id}", json={"treatment_ids": [str(ICSI)]})

    # The slugs looked up for cache tags cover the page it left and the page it joined
    assert treatment_ids_in(mock_db.scalars.call_args.args[0]) == {IVF, ICSI}
    assert len(refreshed) == 1


def test_editing_a_draft_refreshes_nothing(mock_db, refreshed):
    mock_db.faq = make_faq(status="draft")

    TestClient(app).patch(f"{URL}/{mock_db.faq.id}", json={"question": "New?"})

    assert refreshed == []


@pytest.mark.parametrize(("status", "expected"), [("published", [["faqs"]]), ("draft", [])])
def test_delete_refreshes_only_if_it_was_public(mock_db, refreshed, status, expected):
    mock_db.faq = make_faq(status=status)

    TestClient(app).delete(f"{URL}/{mock_db.faq.id}")

    assert refreshed == expected


def test_create_refreshes_nothing(mock_db, refreshed):
    TestClient(app).post(URL, json={"question": "Q?", "answer": "A.", "on_faqs_page": True})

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
    mock_db.faq = make_faq(status="draft")

    response = TestClient(app).post(f"{URL}/{mock_db.faq.id}/publish")

    assert response.status_code == 200
    mock_db.commit.assert_awaited_once()


# ------------------------------------------------------------------------------
# 5. POST /api/v1/faqs/reorder (one page; on the FAQs page, one category)
# ------------------------------------------------------------------------------


def on_page(*faqs, page="faqs"):
    """Rows as the reorder query returns them: (placement on that page, faq)."""
    return [(next(p for p in f.placements if p.key == page), f) for f in faqs]


def reorder(ids, page="faqs"):
    where = {"treatment_id": str(page)} if isinstance(page, uuid.UUID) else {"page": page}
    return TestClient(app).post(f"{URL}/reorder", json={**where, "ids": [str(i) for i in ids]})


def test_reorder_sets_order_on_that_page_only(mock_db, refreshed):
    first, second = make_faq(pages=("faqs", IVF)), make_faq(pages=(IVF,))
    mock_db.rows = on_page(first, second, page=IVF)
    mock_db.number = 2  # every FAQ in the group was sent
    mock_db.slugs = ["ivf"]

    response = reorder([second.id, first.id], page=IVF)
    query = mock_db.execute.call_args.args[0]

    assert response.status_code == 200
    assert [f["id"] for f in response.json()["data"]] == [str(second.id), str(first.id)]
    assert [p.order for p in second.placements] == [0]
    assert [p.order for p in first.placements] == [0, 1]  # FAQs page unchanged, IVF now 1
    assert has_condition(query, FAQPlacement.treatment_id == IVF)
    mock_db.commit.assert_awaited_once()
    assert refreshed == [["faqs", "treatment:ivf"]]


def test_reorder_rejects_mixed_categories(mock_db):
    mock_db.rows = on_page(make_faq(), make_faq(category="costs"))

    response = reorder([faq.id for _, faq in mock_db.rows])

    assert response.status_code == 422
    mock_db.commit.assert_not_awaited()


def test_reorder_faq_not_on_that_page_is_404(mock_db):
    known = make_faq()
    mock_db.rows = on_page(known)  # the second id isn't on this page (or isn't live)

    response = reorder([known.id, uuid.uuid4()])
    query = mock_db.execute.call_args.args[0]

    assert response.status_code == 404
    assert has_condition(query, FAQ.deleted_at.is_(None))


@pytest.mark.parametrize("ids", [[], "repeat"])
def test_reorder_rejects_empty_or_repeated_ids(mock_db, ids):
    same = uuid.uuid4()
    response = reorder([same, same] if ids == "repeat" else ids)

    assert response.status_code == 422
    mock_db.execute.assert_not_awaited()


def test_reorder_needs_every_faq_in_the_group(mock_db):
    mock_db.rows = on_page(make_faq(), make_faq())
    mock_db.number = 3  # the group has one more FAQ than was sent

    response = reorder([faq.id for _, faq in mock_db.rows])

    assert response.status_code == 422
    assert response.json()["detail"] == "Send every FAQ on the page (or topic), in the new order"
    mock_db.commit.assert_not_awaited()


def group_size_query(mock_db):
    """The count of FAQs the reorder must include (the last number asked for)."""
    return mock_db.scalar.call_args.args[0]


def test_faqs_page_reorders_one_topic_at_a_time(mock_db):
    mock_db.rows = on_page(make_faq(), make_faq())  # both "process"
    mock_db.number = 2

    assert reorder([faq.id for _, faq in mock_db.rows]).status_code == 200
    assert has_condition(group_size_query(mock_db), FAQ.category == "process")


@pytest.mark.parametrize("page", [IVF, "second-opinion"])
def test_one_list_pages_reorder_across_categories(mock_db, page):
    general = make_faq(pages=(page,), category="general")
    process = make_faq(pages=(page,), category="process")
    mock_db.rows = on_page(general, process, page=page)
    mock_db.number = 2  # every FAQ on the page, whatever its category
    mock_db.slugs = ["ivf"]

    response = reorder([process.id, general.id], page=page)

    assert response.status_code == 200
    assert (process.placements[0].order, general.placements[0].order) == (0, 1)
    assert not has_condition(group_size_query(mock_db), FAQ.category == "general")
    mock_db.commit.assert_awaited_once()


def test_one_list_pages_still_need_every_faq(mock_db):
    mock_db.rows = on_page(make_faq(pages=(IVF,)), page=IVF)
    mock_db.number = 2  # another FAQ, in any category, is on the IVF page too

    response = reorder([faq.id for _, faq in mock_db.rows], page=IVF)

    assert response.status_code == 422
    mock_db.commit.assert_not_awaited()


def test_reordering_drafts_only_refreshes_nothing(mock_db, refreshed):
    mock_db.rows = on_page(make_faq(status="draft"), make_faq(status="draft"))
    mock_db.number = 2

    assert reorder([faq.id for _, faq in mock_db.rows]).status_code == 200
    assert refreshed == []


def test_reorder_route_is_not_mistaken_for_an_faq_id(mock_db):
    response = TestClient(app).post(f"{URL}/reorder", json={})

    # The reorder schema answered (missing "ids"), not a /{faq_id} route
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "ids"]


# ------------------------------------------------------------------------------
# 6. Admin login: every admin route needs an admin; the public list stays open
# ------------------------------------------------------------------------------

ADMIN_ROUTES = [
    ("get", "/all"),
    ("post", ""),
    ("post", "/reorder"),
    ("patch", "/{id}"),
    ("post", "/{id}/publish"),
    ("delete", "/{id}"),
]


def call(method, path):
    url = URL + path.replace("{id}", str(uuid.uuid4()))
    return TestClient(app).request(method, url, json={})


@pytest.mark.parametrize(("method", "path"), ADMIN_ROUTES)
def test_admin_routes_need_login(mock_db, method, path):
    log_in(None)

    response = call(method, path)

    assert response.status_code == 401
    mock_db.commit.assert_not_awaited()


@pytest.mark.parametrize(("method", "path"), ADMIN_ROUTES)
def test_admin_routes_reject_roles_without_content_access(mock_db, method, path):
    log_in("enquiry_handler")

    response = call(method, path)

    assert response.status_code == 403
    mock_db.commit.assert_not_awaited()


def test_public_list_needs_no_login(mock_db):
    log_in(None)

    assert TestClient(app).get(URL).status_code == 200
    assert TestClient(app).get(f"{URL}?treatment=ivf").status_code == 200


# ------------------------------------------------------------------------------
# 7. The Second Opinion page
# ------------------------------------------------------------------------------

SECOND_OPINION_URL = f"{URL}?page=second-opinion"


def test_create_on_the_second_opinion_page(mock_db):
    payload = {"question": "Q?", "answer": "A.", "on_second_opinion_page": True}

    response = TestClient(app).post(URL, json=payload)
    (placement,) = mock_db.add.call_args.args[0].placements

    assert response.status_code == 201
    assert (placement.page, placement.treatment_id) == ("second-opinion", None)


def test_second_opinion_page_lists_only_its_published_faqs(mock_db):
    query = sent_query(mock_db, SECOND_OPINION_URL)

    assert has_condition(query, FAQPlacement.page == "second-opinion")
    assert has_condition(query, FAQ.status == "published")
    assert has_condition(query, FAQ.deleted_at.is_(None))
    assert TestClient(app).get(f"{URL}?page=blog").status_code == 422  # not a page FAQs go on


@pytest.mark.parametrize(
    ("pages", "on_second_opinion"),
    [
        (("faqs", "second-opinion"), False),  # the FAQs page comes first
        (("second-opinion", IVF), True),  # then Second Opinion, before any treatment
    ],
)
def test_json_ld_page_order_faqs_then_second_opinion(mock_db, pages, on_second_opinion):
    faq = make_faq(pages=pages)
    mock_db.rows = [(faq, 0)]

    item = TestClient(app).get(SECOND_OPINION_URL).json()["data"][0]

    assert item["in_schema"] is on_second_opinion
    if IVF in pages:
        assert in_schema_on(mock_db, "ivf", faq, {IVF: "ivf"}) is False


def test_reorder_on_the_second_opinion_page_only(mock_db, refreshed):
    first, second = make_faq(pages=("faqs", "second-opinion")), make_faq(pages=("second-opinion",))
    mock_db.rows = on_page(first, second, page="second-opinion")
    mock_db.number = 2

    response = reorder([second.id, first.id], page="second-opinion")
    query = mock_db.execute.call_args.args[0]

    assert response.status_code == 200
    assert [p.order for p in first.placements] == [0, 1]  # FAQs page unchanged, now 1 here
    assert has_condition(query, FAQPlacement.page == "second-opinion")
    assert refreshed == [["faqs"]]


def test_unticking_the_only_page_is_refused(mock_db):
    mock_db.faq = make_faq(pages=("second-opinion",))

    response = TestClient(app).patch(
        f"{URL}/{mock_db.faq.id}", json={"on_second_opinion_page": False}
    )

    assert response.status_code == 422
    mock_db.commit.assert_not_awaited()


def test_publishing_refreshes_the_second_opinion_page(mock_db, refreshed):
    # The "faqs" tag is on the Second Opinion page's FAQ request too (lib/faqs.ts)
    mock_db.faq = make_faq(status="draft", pages=("second-opinion",))

    TestClient(app).post(f"{URL}/{mock_db.faq.id}/publish")

    assert refreshed == [["faqs"]]


def test_treatment_id_is_set_only_for_treatment_placements():
    """The database rule, checked by a real SQL engine (SQLite understands it too)."""
    (rule,) = [c for c in PLACEMENT.constraints if isinstance(c, sa.CheckConstraint)]
    engine = sa.create_engine("sqlite://")
    with engine.begin() as conn:
        conn.exec_driver_sql(
            f"CREATE TABLE p (page TEXT, treatment_id TEXT, CHECK ({rule.sqltext}))"
        )

        def allowed(page, treatment_id) -> bool:
            try:
                with conn.begin_nested():
                    conn.exec_driver_sql("INSERT INTO p VALUES (?, ?)", (page, treatment_id))
                return True
            except sa.exc.IntegrityError:
                return False

        assert allowed("treatment", "ivf-id")
        assert allowed("faqs", None) and allowed("second-opinion", None)
        assert not allowed("faqs", "ivf-id")  # a named page never has a treatment
        assert not allowed("second-opinion", "ivf-id")
        assert not allowed("treatment", None)  # a treatment placement needs its treatment
        assert not allowed("blog", None)  # only known pages


def test_second_opinion_migration(monkeypatch):
    migration = load_migration("c4e8a2f1b6d9_second_opinion_editable")
    fake_op = MagicMock()
    monkeypatch.setattr(migration, "op", fake_op)

    migration.upgrade()
    sqls = [str(c.args[0]) for c in fake_op.execute.call_args_list]
    (index,) = fake_op.create_index.call_args_list
    (check,) = fake_op.create_check_constraint.call_args_list
    (rule,) = [c for c in PLACEMENT.constraints if isinstance(c, sa.CheckConstraint)]

    # Matches the model, and existing rows become "faqs" or "treatment"
    assert fake_op.add_column.call_args.args[1].name == "page"
    assert "THEN 'faqs' ELSE 'treatment'" in sqls[0]
    assert fake_op.alter_column.call_args.kwargs == {"nullable": False}
    assert index.args[:3] == ("uq_faq_placements_page", "faq_placements", ["faq_id", "page"])
    assert check.args == ("ck_faq_placements_page", "faq_placements", str(rule.sqltext))
    # Starting content: drafts, and only when the page has none yet
    faq_inserts = [s for s in sqls if s.startswith("INSERT INTO faqs")]
    assert len(faq_inserts) == 3
    assert all("'draft'" in s and "NOT EXISTS" in s for s in faq_inserts)
    page_updates = [s for s in sqls if s.startswith("UPDATE pages")]
    assert all("sections IS NULL" in s for s in page_updates)
    assert "pending_changes" in page_updates[0] and "status = 'published'" in page_updates[0]

    fake_op.reset_mock()
    migration.downgrade()  # can be undone
    sqls = " ".join(str(c.args[0]) for c in fake_op.execute.call_args_list)
    assert "DELETE FROM faq_placements WHERE page = 'second-opinion'" in sqls
    assert fake_op.drop_column.call_args.args == ("faq_placements", "page")
    assert fake_op.create_index.call_args.args[0] == "uq_faq_placements_faqs_page"
