"""Tests for patient reviews: sending (always pending), the public lists, admin approval (mocked DB)."""

import importlib.util
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import cast
from unittest.mock import AsyncMock, MagicMock

import pytest
import sqlalchemy as sa
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql

from app import seed
from app.api.v1 import reviews as reviews_api
from app.core.database import get_db
from app.main import app
from app.models.review import Review
from app.schemas.person_name import NAME_ERROR
from app.schemas.review import CONSENT_VERSION, NO_NAME, display_name
from tests.helpers import has_condition, log_in, record_refreshes

URL = "/api/v1/reviews"
TABLE = cast(sa.Table, Review.__table__)
VERSIONS = Path(__file__).parents[1] / "migrations/versions"
SEND = {
    "name": "Anjali & Rohit Kapoor",
    "body": "Kind and clear at every visit.",
    "rating": 5,
    "consent": True,
}


def make_review(**overrides) -> Review:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "name": "Anjali & Rohit Kapoor",
        "body": "Kind and clear at every visit.",
        "rating": 5,
        "status": "published",
        "on_homepage": True,
        "on_about": False,
        "consent_at": now,
        "consent_version": CONSENT_VERSION,
        "published_at": now,
        "created_at": now,
        "updated_at": now,
    }
    return Review(**{**fields, **overrides})


@pytest.fixture
def mock_db():
    """A fake session: .review is found by id, .rows is what list queries return."""
    db = AsyncMock()
    db.add, db.review, db.rows = MagicMock(), make_review(), []
    result = MagicMock()
    result.scalars.return_value.all.side_effect = lambda: db.rows
    db.execute.return_value = result
    db.get.side_effect = lambda model, id: db.review
    db.scalar.return_value = 0  # other published reviews on the page (the limit check)
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def human_and_not_rate_limited(monkeypatch):
    """Turnstile passes and the rate limit allows the request, unless a test says otherwise."""
    monkeypatch.setattr(reviews_api, "verify_turnstile_token", AsyncMock(return_value=True))
    monkeypatch.setattr(reviews_api, "enforce_rate_limit", AsyncMock())


@pytest.fixture(autouse=True)
def admin_logged_in():
    log_in("admin")
    yield
    log_in(None)


@pytest.fixture
def refreshed(monkeypatch):
    return record_refreshes(monkeypatch)


def saved_review(db) -> Review | None:
    rows = [c.args[0] for c in db.add.call_args_list if isinstance(c.args[0], Review)]
    return rows[0] if rows else None


# ------------------------------------------------------------------------------
# 1. Table and migration
# ------------------------------------------------------------------------------


def sql_type(col):
    return str(col.type.compile(dialect=postgresql.dialect()))


def load_migration(filename, monkeypatch):
    """A migration file with a fake `op`, to see what it would do to the database."""
    spec = importlib.util.spec_from_file_location("m", VERSIONS / filename)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    fake_op = MagicMock()
    monkeypatch.setattr(migration, "op", fake_op)
    return migration, fake_op


CREATE_TABLE = "d7a3c9e2f415_create_reviews_table.py"
ADD_CONSENT_VERSION = "f3a9d2c7b1e4_add_review_consent_version.py"


def test_migrations_match_the_model(monkeypatch):
    create, create_op = load_migration(CREATE_TABLE, monkeypatch)
    add, add_op = load_migration(ADD_CONSENT_VERSION, monkeypatch)

    create.upgrade()
    add.upgrade()
    name, *items = create_op.create_table.call_args.args
    columns = {i.name: i for i in items if isinstance(i, sa.Column)}
    added = add_op.add_column.call_args.args[1]
    columns[added.name] = added
    checks = {i.name: str(i.sqltext) for i in items if isinstance(i, sa.CheckConstraint)}
    model_checks = {
        c.name: str(c.sqltext) for c in TABLE.constraints if isinstance(c, sa.CheckConstraint)
    }

    assert name == "reviews" and set(columns) == set(TABLE.c.keys())
    for col in TABLE.c:
        assert (sql_type(columns[col.name]), columns[col.name].nullable) == (
            sql_type(col),
            col.nullable,
        ), col.name
    assert checks == model_checks  # status is pending/published, rating 1 to 5
    assert "status IN ('pending', 'published')" in checks["ck_reviews_status"]


def test_consent_version_migration_gives_old_reviews_version_1(monkeypatch):
    migration, op = load_migration(ADD_CONSENT_VERSION, monkeypatch)

    migration.upgrade()
    table, column = op.add_column.call_args.args
    assert (table, column.name, column.nullable) == ("reviews", "consent_version", False)
    assert column.server_default.arg == "1"  # fills in the reviews saved before
    op.alter_column.assert_called_once_with("reviews", "consent_version", server_default=None)

    migration.downgrade()
    op.drop_column.assert_called_once_with("reviews", "consent_version")


# ------------------------------------------------------------------------------
# 2-3. Sending a review: always pending, consent required, spam checks
# ------------------------------------------------------------------------------


def test_sending_saves_a_pending_review(mock_db):
    response = TestClient(app).post(URL, json={**SEND, "name": "  "})  # name is optional
    review = saved_review(mock_db)

    assert response.status_code == 201
    assert (review.status, review.name) == ("pending", None)
    assert not review.on_homepage and not review.on_about  # on no page until the admin ticks it
    assert review.consent_at is not None
    assert review.consent_version == CONSENT_VERSION  # which wording the patient agreed to
    mock_db.commit.assert_awaited_once()


@pytest.mark.parametrize("name", ["Ravi 98765", "ravi@mail.com", "Dr. Mehta", " Anjali"])
def test_sending_refuses_a_name_that_is_not_letters(mock_db, name):
    response = TestClient(app).post(URL, json={**SEND, "name": name})

    assert response.status_code == 422
    assert NAME_ERROR in response.json()["detail"][0]["msg"]
    assert saved_review(mock_db) is None


def test_sending_keeps_a_couple_and_drops_a_trailing_space(mock_db):
    TestClient(app).post(URL, json={**SEND, "name": "Anjali & Rohit Kapoor "})

    assert saved_review(mock_db).name == "Anjali & Rohit Kapoor"


@pytest.mark.parametrize(
    "change",
    [
        {"consent": False},  # no consent
        {"consent": None},
        {"body": ""},  # empty
        {"body": "x" * 601},  # too long
        {"rating": 0},  # outside 1-5
        {"rating": 6},
    ],
)
def test_sending_refuses_invalid_input(mock_db, change):
    response = TestClient(app).post(URL, json={**SEND, **change})

    assert response.status_code == 422
    assert saved_review(mock_db) is None


def test_sending_without_a_rating_is_refused(mock_db):
    payload = {k: v for k, v in SEND.items() if k != "rating"}

    assert TestClient(app).post(URL, json=payload).status_code == 422
    assert TestClient(app).post(URL, json={**SEND, "rating": None}).status_code == 422
    assert saved_review(mock_db) is None


def test_a_filled_honeypot_is_not_saved(mock_db):
    response = TestClient(app).post(URL, json={**SEND, "honeypot": "https://spam.example"})

    assert response.status_code == 201  # look successful to the bot
    assert saved_review(mock_db) is None


def test_failed_security_check_is_400(mock_db, monkeypatch):
    monkeypatch.setattr(reviews_api, "verify_turnstile_token", AsyncMock(return_value=False))

    assert TestClient(app).post(URL, json=SEND).status_code == 400
    assert saved_review(mock_db) is None


def test_too_many_reviews_is_429(mock_db, monkeypatch):
    refuse = HTTPException(status_code=429, detail="Too many requests")
    monkeypatch.setattr(reviews_api, "enforce_rate_limit", AsyncMock(side_effect=refuse))

    assert TestClient(app).post(URL, json=SEND).status_code == 429
    assert saved_review(mock_db) is None


# ------------------------------------------------------------------------------
# 4-5. Public lists and how names are shown
# ------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("page", "column", "limit"), [("home", Review.on_homepage, 6), ("about", Review.on_about, 10)]
)
def test_public_list_is_published_reviews_ticked_for_that_page(mock_db, page, column, limit):
    log_in(None)  # open to everyone

    response = TestClient(app).get(f"{URL}?page={page}")
    query = mock_db.execute.call_args.args[0]

    assert response.status_code == 200
    assert has_condition(query, Review.status == "published")  # never pending
    assert has_condition(query, column.is_(True))
    assert query._order_by_clauses[0].compare(Review.published_at.desc())  # newest first
    assert query._limit_clause.value == limit
    assert TestClient(app).get(f"{URL}?page=blog").status_code == 422


def test_public_list_never_sends_the_full_name(mock_db):
    mock_db.rows = [make_review(name="Anjali & Rohit Kapoor"), make_review(name=None, rating=None)]

    data = TestClient(app).get(f"{URL}?page=home").json()["data"]

    assert [d["display_name"] for d in data] == ["Anjali & Rohit K.", NO_NAME]
    assert all(set(d) == {"id", "display_name", "body", "rating"} for d in data)
    assert "Kapoor" not in str(data)


@pytest.mark.parametrize(
    ("name", "shown"),
    [
        ("Anjali & Rohit Kapoor", "Anjali & Rohit K."),
        ("Ritu Mehra", "Ritu M."),
        ("Ritu", "Ritu"),
        ("Anjali & Rohit", "Anjali & Rohit"),
        ("ravi shankar jai singh", "Ravi Shankar Jai S."),  # each word starts with a capital
        ("anjali & rohit kapoor", "Anjali & Rohit K."),
        ("riya McDonald singh", "Riya McDonald S."),  # only the first letter changes
        ("ritu", "Ritu"),
        (None, "A Matsalya patient"),
        ("   ", "A Matsalya patient"),
    ],
)
def test_display_name(name, shown):
    assert display_name(name) == shown


# ------------------------------------------------------------------------------
# 6. Admin login
# ------------------------------------------------------------------------------

ADMIN_ROUTES = [
    ("get", "/all"),
    ("patch", "/{id}"),
    ("post", "/{id}/publish"),
    ("post", "/{id}/unpublish"),
    ("delete", "/{id}"),
]


@pytest.mark.parametrize(("method", "path"), ADMIN_ROUTES)
@pytest.mark.parametrize(("role", "expected"), [(None, 401), ("enquiry_handler", 403)])
def test_admin_routes_need_access(mock_db, method, path, role, expected):
    log_in(role)

    response = TestClient(app).request(
        method, URL + path.replace("{id}", str(uuid.uuid4())), json={}
    )

    assert response.status_code == expected
    mock_db.commit.assert_not_awaited()


# ------------------------------------------------------------------------------
# 7-8. Admin actions, and refreshing the website only when something public changed
# ------------------------------------------------------------------------------


def test_admin_list_by_status(mock_db):
    TestClient(app).get(f"{URL}/all?status=published")

    assert has_condition(mock_db.execute.call_args.args[0], Review.status == "published")


def test_publish_and_unpublish(mock_db, refreshed):
    mock_db.review = make_review(status="pending", published_at=None)
    client = TestClient(app)

    published = client.post(f"{URL}/{mock_db.review.id}/publish").json()["data"]
    assert (published["status"], published["display_name"]) == ("published", "Anjali & Rohit K.")
    assert mock_db.review.published_at is not None
    assert client.post(f"{URL}/{mock_db.review.id}/unpublish").json()["data"]["status"] == "pending"
    assert refreshed == [["reviews", "home", "page:about"]] * 2


def test_edit_changes_only_sent_fields_and_cannot_empty_the_text(mock_db):
    review = mock_db.review = make_review(on_about=False)
    client = TestClient(app)

    response = client.patch(f"{URL}/{review.id}", json={"body": "Shortened.", "on_about": True})

    assert response.status_code == 200
    assert (review.body, review.on_about, review.rating) == ("Shortened.", True, 5)
    assert client.patch(f"{URL}/{review.id}", json={"body": None}).status_code == 422
    assert client.patch(f"{URL}/{review.id}", json={"body": ""}).status_code == 422


def test_admin_may_write_the_name_freely(mock_db):
    review = mock_db.review

    response = TestClient(app).patch(f"{URL}/{review.id}", json={"name": "Dr. Anjali Kapoor"})

    assert response.status_code == 200  # the letters-only rule is for the website form
    assert review.name == "Dr. Anjali Kapoor"


def test_delete(mock_db, refreshed):
    review = mock_db.review

    assert TestClient(app).delete(f"{URL}/{review.id}").status_code == 204
    mock_db.delete.assert_awaited_once_with(review)
    assert refreshed == [["reviews", "home", "page:about"]]


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [("patch", "", {"body": "Edited."}), ("post", "/unpublish", None), ("delete", "", None)],
)
def test_changing_a_pending_review_refreshes_nothing(mock_db, refreshed, method, path, body):
    mock_db.review = make_review(status="pending")

    TestClient(app).request(method, f"{URL}/{mock_db.review.id}{path}", json=body)

    assert refreshed == []


def test_unknown_review_is_404(mock_db):
    mock_db.review = None

    assert TestClient(app).post(f"{URL}/{uuid.uuid4()}/publish").status_code == 404


# ------------------------------------------------------------------------------
# 9. Seed
# ------------------------------------------------------------------------------


@pytest.mark.asyncio
@pytest.mark.parametrize(("existing", "added"), [(0, len(seed.SEED_REVIEWS)), (3, 0)])
async def test_seed_adds_sample_reviews_only_to_an_empty_table(existing, added):
    db = AsyncMock()
    db.add = MagicMock()
    db.scalar.return_value = existing

    assert await seed.seed_reviews(db) == added
    rows = [c.args[0] for c in db.add.call_args_list]
    assert len(rows) == added
    assert all(r.status == "published" and r.on_homepage and r.on_about for r in rows)
    assert all(r.consent_version == CONSENT_VERSION for r in rows)


# ------------------------------------------------------------------------------
# 11. Page limits: at most 6 published reviews on the Homepage and 10 on the About page
# ------------------------------------------------------------------------------


@pytest.mark.parametrize(("field", "limit"), [("on_homepage", 6), ("on_about", 10)])
def test_ticking_a_full_page_is_refused(mock_db, field, limit):
    review = mock_db.review = make_review(on_homepage=False, on_about=False)
    mock_db.scalar.return_value = limit

    response = TestClient(app).patch(f"{URL}/{review.id}", json={field: True})

    assert response.status_code == 409
    assert f"already shows {limit} reviews" in response.json()["detail"]
    mock_db.commit.assert_not_awaited()


@pytest.mark.parametrize(("field", "limit"), [("on_homepage", 6), ("on_about", 10)])
def test_publishing_onto_a_full_page_is_refused(mock_db, field, limit):
    pages = {"on_homepage": False, "on_about": False, field: True}
    review = mock_db.review = make_review(status="pending", published_at=None, **pages)
    mock_db.scalar.return_value = limit

    assert TestClient(app).post(f"{URL}/{review.id}/publish").status_code == 409
    assert review.status == "pending"
    mock_db.commit.assert_not_awaited()


@pytest.mark.parametrize(
    ("start", "change", "others"),
    [
        ({"on_homepage": True}, {"on_homepage": False}, 6),  # unticking
        ({"on_homepage": True}, {"body": "Edited."}, 6),  # editing a review already counted
        ({"on_homepage": False}, {"on_homepage": True}, 5),  # below the limit
    ],
)
def test_changes_that_fit_the_limit_still_work(mock_db, start, change, others):
    review = mock_db.review = make_review(**start)
    mock_db.scalar.return_value = others

    assert TestClient(app).patch(f"{URL}/{review.id}", json=change).status_code == 200
    mock_db.commit.assert_awaited_once()


def page_locks(db) -> list[tuple[int, str]]:
    """(position among the session calls, SQL) of each "wait in line" lock the endpoint took."""
    statements = [
        (
            i,
            str(
                c.args[0].compile(
                    dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}
                )
            ),
        )
        for i, c in enumerate(db.mock_calls)
        if c[0] == "execute"
    ]
    return [(i, sql) for i, sql in statements if "pg_advisory_xact_lock" in sql]


def first_count(db) -> int:
    return next(i for i, c in enumerate(db.mock_calls) if c[0] == "scalar")


@pytest.mark.parametrize(("field", "page"), [("on_homepage", "home"), ("on_about", "about")])
def test_publishing_onto_a_page_waits_in_line_before_counting(mock_db, field, page):
    pages = {"on_homepage": False, "on_about": False, field: True}
    review = mock_db.review = make_review(status="pending", published_at=None, **pages)

    TestClient(app).post(f"{URL}/{review.id}/publish")
    locks = page_locks(mock_db)

    # Two admins publishing at once can't both count "5 of 6": the second waits for the first
    assert len(locks) == 1 and f"hashtext('reviews:{page}')" in locks[0][1]
    assert locks[0][0] < first_count(mock_db)


def test_editing_a_review_already_on_the_page_needs_no_lock(mock_db):
    review = mock_db.review = make_review(on_homepage=True)

    TestClient(app).patch(f"{URL}/{review.id}", json={"body": "Edited."})

    assert page_locks(mock_db) == []
    mock_db.scalar.assert_not_awaited()


def test_pending_reviews_can_be_ticked_for_a_full_page(mock_db):
    review = mock_db.review = make_review(status="pending", on_homepage=False)
    mock_db.scalar.return_value = 6

    assert (
        TestClient(app).patch(f"{URL}/{review.id}", json={"on_homepage": True}).status_code == 200
    )


def test_submit_review_rejects_oversized_turnstile_token(mock_db):
    res = TestClient(app).post(URL, json={**SEND, "turnstile_token": "x" * 2049})
    assert res.status_code == 422
