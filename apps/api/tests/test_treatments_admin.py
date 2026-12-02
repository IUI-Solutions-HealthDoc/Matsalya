"""Tests for the treatment admin: create and edit, drafts of edits to live treatments (mocked DB)."""

import importlib.util
import uuid
from datetime import UTC, datetime
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql

from app import seed
from app.core.database import get_db
from app.main import app
from app.models.faq import FAQ
from app.models.faq_placement import FAQPlacement
from app.models.treatment import Treatment
from app.services import publishing, revalidation
from tests.helpers import IMAGE_ONLY, has_condition, library_file, log_in, record_refreshes

URL = "/api/v1/treatments"
STEP = {"title": "Stimulation", "description": "Daily injections.", "duration": "10–12 days"}


def make_treatment(**overrides) -> Treatment:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "slug": "ivf",
        "title": "IVF",
        "short_description": "In vitro fertilisation",
        "category": "advanced",
        "who_its_for": [{"title": "Blocked tubes", "text": "When tubes are blocked."}],
        "process_steps": [STEP],
        "body": {"type": "doc", "content": []},
        "order": 0,
        "status": "published",
        "pending_changes": None,
        "lock_version": 3,
        "created_at": now,
        "updated_at": now,
    }
    fields.update(overrides)
    return Treatment(**fields)


def fill_db_defaults(obj) -> None:
    """Stands in for refresh(): fills the values Postgres would generate."""
    now = datetime.now(UTC)
    obj.id, obj.created_at, obj.updated_at = obj.id or uuid.uuid4(), now, now


@pytest.fixture
def mock_db():
    """A fake session. Per test, set .treatment (one by id), .slug_owner (id already using a
    slug, or None), .media (image found by id, or None), .number (next position), .rows and
    .faqs (the FAQs shown on the treatment being deleted)."""
    db = AsyncMock()
    db.add = MagicMock()  # Session.add is not async
    db.treatment, db.slug_owner, db.media, db.number, db.rows = make_treatment(), None, None, 0, []
    db.faqs = []

    def scalar(stmt):
        expr = stmt.column_descriptions[0]["expr"]
        if expr is Treatment:
            return db.treatment
        return db.slug_owner if expr is Treatment.id else db.number

    result = MagicMock()
    result.scalars.return_value.all.side_effect = lambda: db.rows
    result.scalar_one_or_none.side_effect = lambda: db.rows[0] if db.rows else None
    db.execute.return_value = result
    db.scalar.side_effect = scalar
    db.scalars.side_effect = lambda stmt: MagicMock(unique=lambda: MagicMock(all=lambda: db.faqs))
    db.get.side_effect = lambda model, id: db.media
    db.refresh.side_effect = fill_db_defaults
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def admin_logged_in():
    """Every test runs as a logged-in admin unless it says otherwise."""
    log_in("admin")
    yield
    log_in(None)


@pytest.fixture(autouse=True)
def refreshed(monkeypatch):
    return record_refreshes(monkeypatch)


def call(method, path, body=None):
    return TestClient(app).request(method, URL + path, json=body)


# ------------------------------------------------------------------------------
# 1. Create
# ------------------------------------------------------------------------------


def test_create_saves_a_draft_with_a_slug_from_the_title(mock_db, refreshed):
    mock_db.number = 4  # treatments already at positions 0..3

    response = call("post", "", {"title": "Egg Freezing & Storage", "process_steps": [STEP]})
    saved = mock_db.add.call_args.args[0]

    assert response.status_code == 201
    assert (saved.slug, saved.status, saved.order, saved.lock_version) == (
        "egg-freezing-storage",
        "draft",
        4,
        1,
    )
    assert response.json()["data"]["process_steps"] == [STEP]
    assert refreshed == []  # a draft isn't on the website


def test_create_refuses_a_slug_used_by_another_live_treatment(mock_db):
    mock_db.slug_owner = uuid.uuid4()

    response = call("post", "", {"title": "IVF"})
    slug_query = mock_db.scalar.call_args_list[0].args[0]

    assert response.status_code == 409
    # Deleted treatments don't count, so their slug can be reused
    assert has_condition(slug_query, Treatment.deleted_at.is_(None))
    mock_db.add.assert_not_called()


@pytest.mark.parametrize(
    "body",
    [
        {"title": "IVF", "featured_media_id": str(uuid.uuid4())},  # no such image
        {"title": "!!!"},  # nothing to make a slug from
        {"title": "IVF", "slug": "Not Valid"},
        {"title": "IVF", "process_steps": [{"title": "No description"}]},
    ],
)
def test_create_rejects_invalid_input(mock_db, body):
    assert call("post", "", body).status_code == 422
    mock_db.add.assert_not_called()


# ------------------------------------------------------------------------------
# 2–4. Edit: drafts in place, live treatments as pending changes, lock_version
# ------------------------------------------------------------------------------


def test_editing_a_draft_saves_in_place(mock_db):
    treatment = mock_db.treatment = make_treatment(status="draft")

    response = call("patch", f"/{treatment.id}", {"lock_version": 3, "title": "IVF Treatment"})

    assert response.status_code == 200
    assert treatment.title == "IVF Treatment" and treatment.pending_changes is None
    assert treatment.lock_version == 4


def test_editing_a_live_treatment_keeps_the_live_page(mock_db, refreshed):
    treatment = mock_db.treatment = make_treatment()
    body = {"lock_version": 3, "title": "IVF Treatment", "process_steps": [STEP, STEP]}

    response = call("patch", f"/{treatment.id}", body)
    data = response.json()["data"]

    assert treatment.title == "IVF" and len(treatment.process_steps) == 1  # live values unchanged
    assert treatment.pending_changes["title"] == "IVF Treatment"
    assert (data["title"], len(data["process_steps"])) == ("IVF Treatment", 2)  # the draft view
    assert data["has_pending_changes"] and treatment.lock_version == 4
    assert refreshed == []  # nothing public changed


def test_admin_list_shows_unpublished_changes(mock_db):
    mock_db.rows = [
        make_treatment(
            category="women", pending_changes={"title": "IVF Treatment", "category": "advanced"}
        )
    ]

    (row,) = call("get", "/admin").json()["data"]

    assert row["title"] == "IVF Treatment" and row["has_pending_changes"]
    assert row["category"] == "advanced"  # the Group column shows the group being edited


def test_stale_lock_version_is_409_and_saves_nothing(mock_db):
    treatment = mock_db.treatment = make_treatment(lock_version=5)

    response = call("patch", f"/{treatment.id}", {"lock_version": 4, "title": "Changed"})

    assert response.status_code == 409
    assert treatment.title == "IVF" and treatment.lock_version == 5
    mock_db.commit.assert_not_awaited()


def test_edit_refuses_a_slug_taken_by_another_treatment(mock_db):
    treatment = mock_db.treatment = make_treatment(status="draft")
    mock_db.slug_owner = uuid.uuid4()

    response = call("patch", f"/{treatment.id}", {"lock_version": 3, "slug": "icsi"})

    assert response.status_code == 409 and treatment.slug == "ivf"


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("post", "", {"title": "Preview"}),  # the address made from the title
        ("post", "", {"title": "IVF", "slug": "admin"}),
        ("patch", "/{id}", {"lock_version": 3, "slug": "preview"}),
    ],
)
def test_reserved_addresses_are_refused(mock_db, method, path, body):
    response = call(method, path.replace("{id}", str(mock_db.treatment.id)), body)

    assert response.status_code == 422 and "reserved" in response.json()["detail"]
    mock_db.commit.assert_not_awaited()


def test_preview_shows_unpublished_changes(mock_db):
    pending = {"title": "IVF Treatment", "process_steps": [STEP, STEP]}
    treatment = mock_db.treatment = make_treatment(pending_changes=pending)

    data = call("get", f"/admin/{treatment.id}").json()["data"]

    assert (data["title"], len(data["process_steps"])) == ("IVF Treatment", 2)  # the edits
    assert data["short_description"] == "In vitro fertilisation"  # unchanged fields stay live


@pytest.mark.parametrize(("method", "path"), [("get", "/admin/{id}"), ("patch", "/{id}")])
def test_unknown_or_deleted_treatment_is_404(mock_db, method, path):
    mock_db.treatment = None

    response = call(method, path.replace("{id}", str(uuid.uuid4())), {"lock_version": 1})

    assert response.status_code == 404
    assert has_condition(mock_db.scalar.call_args.args[0], Treatment.deleted_at.is_(None))


# ------------------------------------------------------------------------------
# 9–10. Login, and the public pages never show drafts or pending edits
# ------------------------------------------------------------------------------

ADMIN_ROUTES = [
    ("get", "/admin"),
    ("get", "/admin/{id}"),
    ("post", ""),
    ("patch", "/{id}"),
    ("post", "/reorder"),
    ("post", "/{id}/publish"),
    ("delete", "/{id}"),
]


@pytest.mark.parametrize(("method", "path"), ADMIN_ROUTES)
@pytest.mark.parametrize(("role", "expected"), [(None, 401), ("enquiry_handler", 403)])
def test_admin_routes_need_access(mock_db, method, path, role, expected):
    log_in(role)

    response = call(method, path.replace("{id}", str(uuid.uuid4())), {"lock_version": 1})

    assert response.status_code == expected
    mock_db.commit.assert_not_awaited()


def test_public_pages_need_no_login_and_show_live_values(mock_db):
    log_in(None)
    mock_db.rows = [make_treatment(pending_changes={"title": "Unpublished title"})]

    assert call("get", "").status_code == 200
    detail = call("get", "/ivf").json()["data"]

    assert detail["title"] == "IVF"  # never the pending edit


# ------------------------------------------------------------------------------
# 5–6, 11. Publish: required content, merging edits, slug redirects
# ------------------------------------------------------------------------------

BODY = {
    "type": "doc",
    "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Hi"}]}],
}


@pytest.fixture
def redirects(monkeypatch):
    """Records the slug redirects publish asks for, instead of writing them."""
    calls = []

    async def record(db, entity_type, old_slug, new_slug):
        calls.append((entity_type, old_slug, new_slug))

    monkeypatch.setattr(publishing, "record_slug_redirect", record)
    return calls


def publish(treatment):
    return call("post", f"/{treatment.id}/publish", {"lock_version": treatment.lock_version})


@pytest.mark.parametrize(
    ("missing", "message"),
    [
        ({"short_description": "  "}, "a short description"),
        ({"body": {"type": "doc", "content": []}}, "the overview text"),
        ({"process_steps": []}, "at least one process step"),
        ({"category": None}, "a group"),  # no tab on the Treatments page to show it under
    ],
)
def test_publish_refuses_until_required_content_is_there(mock_db, refreshed, missing, message):
    treatment = mock_db.treatment = make_treatment(status="draft", **{"body": BODY, **missing})

    response = publish(treatment)

    assert response.status_code == 422 and message in response.json()["detail"]
    assert treatment.status == "draft" and refreshed == []
    mock_db.commit.assert_not_awaited()


@pytest.mark.parametrize("step", ["create", "edit", "publish"])
@pytest.mark.parametrize("kind", ["image", "document"])
def test_the_main_image_must_be_an_image_from_the_library(mock_db, redirects, step, kind):
    """An image is accepted at every step; a PDF is refused and nothing is saved."""
    media = mock_db.media = library_file(kind)
    treatment = mock_db.treatment = make_treatment(
        status="draft", body=BODY, featured_media_id=media.id
    )
    image = {"featured_media_id": str(media.id)}

    if step == "create":
        response = call("post", "", {"title": "Egg Freezing", **image})
    elif step == "edit":
        response = call("patch", f"/{treatment.id}", {"lock_version": 3, **image})
    else:
        response = publish(treatment)

    if kind == "image":
        assert response.status_code in (200, 201), response.text
    else:
        assert response.status_code == 422
        assert response.json()["detail"] == IMAGE_ONLY
        mock_db.commit.assert_not_awaited()


def test_publishing_a_draft_puts_it_live(mock_db, refreshed, redirects):
    treatment = mock_db.treatment = make_treatment(status="draft", body=BODY, published_at=None)

    response = publish(treatment)

    assert response.status_code == 200
    assert treatment.status == "published" and treatment.published_at is not None
    assert treatment.lock_version == 4
    assert redirects == []  # it was never public, so there's no old link to keep
    assert refreshed == [revalidation.treatment_tags("ivf")]


def test_publish_merges_unpublished_edits(mock_db, refreshed, redirects):
    pending = {"title": "IVF Treatment", "process_steps": [STEP, STEP]}
    treatment = mock_db.treatment = make_treatment(body=BODY, pending_changes=pending)

    publish(treatment)

    assert treatment.title == "IVF Treatment" and len(treatment.process_steps) == 2
    assert treatment.pending_changes is None and redirects == []


def test_publishing_a_new_address_keeps_the_old_link_working(mock_db, refreshed, redirects):
    treatment = mock_db.treatment = make_treatment(body=BODY, pending_changes={"slug": "ivf-care"})

    publish(treatment)

    assert treatment.slug == "ivf-care"
    assert redirects == [("treatment", "ivf", "ivf-care")]
    assert refreshed == [revalidation.treatment_tags("ivf-care", "ivf")]  # both old and new pages


def test_publish_rechecks_the_address(mock_db, refreshed, redirects):
    treatment = mock_db.treatment = make_treatment(body=BODY, pending_changes={"slug": "icsi"})
    mock_db.slug_owner = uuid.uuid4()  # another live treatment took it after the edit was saved

    response = publish(treatment)

    assert response.status_code == 409
    assert treatment.slug == "ivf" and treatment.pending_changes == {"slug": "icsi"}
    assert redirects == [] and refreshed == []
    mock_db.commit.assert_not_awaited()


def test_publish_with_a_stale_lock_version_is_409(mock_db):
    treatment = mock_db.treatment = make_treatment(status="draft", body=BODY, lock_version=5)

    response = call("post", f"/{treatment.id}/publish", {"lock_version": 4})

    assert response.status_code == 409 and treatment.status == "draft"


# ------------------------------------------------------------------------------
# 7–8. Delete and reorder
# ------------------------------------------------------------------------------


@pytest.mark.parametrize(("status", "was_live"), [("published", True), ("draft", False)])
def test_delete_is_soft_and_releases_the_image(mock_db, refreshed, status, was_live):
    treatment = mock_db.treatment = make_treatment(
        status=status, featured_media_id=uuid.uuid4(), pending_changes={"title": "x"}
    )

    response = call("delete", f"/{treatment.id}")

    assert response.status_code == 204 and treatment.deleted_at is not None
    assert treatment.featured_media_id is None and treatment.pending_changes is None
    mock_db.delete.assert_not_called()  # the row stays in the table
    assert refreshed == ([revalidation.treatment_tags("ivf")] if was_live else [])


def faq_on(*pages, status="published") -> FAQ:
    return FAQ(
        id=uuid.uuid4(),
        question="Is egg retrieval painful?",
        answer="It is done under sedation.",
        category="process",
        status=status,
        placements=[FAQPlacement.on(page, i) for i, page in enumerate(pages)],
    )


def test_delete_takes_the_treatment_off_its_faqs(mock_db):
    treatment = mock_db.treatment
    also_on_faqs_page = faq_on("faqs", treatment.id)
    only_here = faq_on(treatment.id)
    mock_db.faqs = [also_on_faqs_page, only_here]
    mock_db.number = 7  # the next position on the FAQs page

    assert call("delete", f"/{treatment.id}").status_code == 204
    found = mock_db.scalars.call_args.args[0]

    # Still on its other page, unchanged: it can be edited again
    assert [p.key for p in also_on_faqs_page.placements] == ["faqs"]
    assert also_on_faqs_page.status == "published"
    # On no page any more: moved last onto the FAQs page, as a draft so nothing goes public
    assert [(p.key, p.order) for p in only_here.placements] == [("faqs", 7)]
    assert only_here.status == "draft"
    assert has_condition(found, FAQPlacement.treatment_id == treatment.id)
    assert has_condition(found, FAQ.deleted_at.is_(None))  # deleted FAQs are left alone
    mock_db.commit.assert_awaited_once()  # saved together with the delete


def test_reorder_sets_the_hub_order(mock_db, refreshed):
    a, b, c = mock_db.rows = [make_treatment(order=n) for n in (5, 6, 7)]

    response = call("post", "/reorder", {"ids": [str(c.id), str(a.id), str(b.id)]})

    assert response.status_code == 200
    assert (c.order, a.order, b.order) == (0, 1, 2)
    assert refreshed == [["treatments", "home"]]


@pytest.mark.parametrize("ids", ["missing", "unknown", "repeated"])
def test_reorder_needs_every_treatment_exactly_once(mock_db, ids):
    a, b = mock_db.rows = [make_treatment(), make_treatment()]
    sent = {
        "missing": [a.id],
        "unknown": [a.id, b.id, uuid.uuid4()],
        "repeated": [a.id, a.id, b.id],
    }

    response = call("post", "/reorder", {"ids": [str(i) for i in sent[ids]]})

    assert response.status_code == 422
    mock_db.commit.assert_not_awaited()


# ------------------------------------------------------------------------------
# Category: the treatments hub groups treatments as For women / For men / Advanced
# ------------------------------------------------------------------------------


def test_category_matches_the_migration(monkeypatch):
    path = Path(__file__).parents[1] / "migrations/versions/e5b2f8a1c3d7_add_treatment_category.py"
    spec = importlib.util.spec_from_file_location("m", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    fake_op = MagicMock()
    monkeypatch.setattr(migration, "op", fake_op)

    migration.upgrade()
    table, column = fake_op.add_column.call_args.args
    name, _, rule = fake_op.create_check_constraint.call_args.args
    model_rule = next(
        c for c in Treatment.__table__.constraints if c.name == "ck_treatments_category"
    )
    column_type = str(column.type.compile(dialect=postgresql.dialect()))
    model_type = str(Treatment.__table__.c.category.type.compile(dialect=postgresql.dialect()))

    assert (table, column.name, column.nullable, column_type) == (
        "treatments",
        "category",
        True,
        model_type,
    )
    assert (name, rule) == ("ck_treatments_category", str(model_rule.sqltext))
    # The four sample treatments get their group; nothing else is touched
    updates = [
        str(c.args[0].compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
        for c in fake_op.execute.call_args_list
    ]
    assert sorted(updates) == sorted(
        f"UPDATE treatments SET category='{group}' WHERE treatments.slug = '{slug}'"
        for slug, group in {
            "iui": "women",
            "egg-freezing": "women",
            "icsi": "men",
            "ivf": "advanced",
        }.items()
    )


def test_create_saves_the_category(mock_db):
    response = call("post", "", {"title": "Semen analysis", "category": "men"})

    assert response.status_code == 201
    assert mock_db.add.call_args.args[0].category == "men"
    assert response.json()["data"]["category"] == "men"


def test_category_can_be_changed_and_cleared(mock_db):
    treatment = mock_db.treatment = make_treatment(status="draft", category="women")

    assert (
        call("patch", f"/{treatment.id}", {"lock_version": 3, "category": "advanced"}).status_code
        == 200
    )
    assert treatment.category == "advanced"
    assert (
        call("patch", f"/{treatment.id}", {"lock_version": 4, "category": None}).status_code == 200
    )
    assert treatment.category is None  # shows under "Other treatments"


def test_changing_a_live_treatments_category_waits_for_publish(mock_db):
    treatment = mock_db.treatment = make_treatment(category="women")

    data = call("patch", f"/{treatment.id}", {"lock_version": 3, "category": "men"}).json()["data"]

    assert treatment.category == "women"  # the website keeps the live group until publish
    assert (treatment.pending_changes["category"], data["category"]) == ("men", "men")


@pytest.mark.parametrize("value", ["kids", "Women", ""])
def test_other_categories_are_refused(mock_db, value):
    treatment = mock_db.treatment

    assert call("post", "", {"title": "IVF", "category": value}).status_code == 422
    assert (
        call("patch", f"/{treatment.id}", {"lock_version": 3, "category": value}).status_code == 422
    )
    mock_db.add.assert_not_called()
    mock_db.commit.assert_not_awaited()


def test_public_list_includes_the_category(mock_db):
    log_in(None)
    mock_db.rows = [make_treatment(category="advanced")]

    (item,) = call("get", "").json()["data"]

    assert item["category"] == "advanced"


def test_seed_gives_each_sample_treatment_its_group():
    groups = {
        t["slug"]: seed.SEED_TREATMENT_CATEGORIES.get(t["slug"]) for t in seed.SEED_TREATMENTS
    }

    assert groups == {
        "ivf": "advanced",
        "iui": "women",
        "icsi": "men",
        "egg-freezing": "women",
        "fertility-evaluation": "advanced",
        "counselling": "advanced",
    }
