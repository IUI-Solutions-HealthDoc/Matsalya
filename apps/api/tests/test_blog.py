import uuid
from datetime import UTC, datetime
from typing import cast
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Index, Table
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateIndex

from app.core.database import get_db
from app.main import app
from app.models.blog_post import BlogPost
from app.models.slug_redirect import SlugRedirect
from app.services import revalidation
from tests.helpers import IMAGE_ONLY, library_file, log_in


@pytest.fixture
def as_admin():
    log_in("admin")
    yield
    log_in(None)


def make_test_blog_post(**kwargs) -> BlogPost:
    now = datetime.now(UTC)
    defaults = {
        "id": uuid.uuid4(),
        "slug": "understanding-ivf-cycle",
        "title": "Understanding the IVF Cycle: Step-by-Step Guide",
        "excerpt": "A comprehensive walkthrough of the IVF process for prospective parents.",
        "content": {
            "type": "doc",
            "content": [{"type": "paragraph", "text": "IVF is a modern..."}],
        },
        "cover_media_id": None,
        "category": "ivf_basics",
        "author_name": None,
        "meta_title": "IVF Process Explained | Matsalya IVF Hospital",
        "meta_description": "Learn how IVF works step-by-step.",
        "status": "published",
        "published_at": now,
        "pending_changes": None,
        "lock_version": 1,
        "deleted_at": None,
        "created_at": now,
        "updated_at": now,
    }
    defaults.update(kwargs)
    post = BlogPost(**defaults)
    post.cover_media = None
    return post


def test_list_blog_posts_empty():
    mock_db = AsyncMock()
    mock_count = MagicMock()
    mock_count.scalar.return_value = 0
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = []
    mock_db.execute.side_effect = [mock_count, mock_result]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/blog")
        assert res.status_code == 200
        json_data = res.json()
        assert json_data["data"] == []
        assert json_data["meta"]["total"] == 0
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_list_blog_posts_with_items():
    post1 = make_test_blog_post()
    mock_db = AsyncMock()
    mock_count = MagicMock()
    mock_count.scalar.return_value = 1
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = [post1]
    mock_db.execute.side_effect = [mock_count, mock_result]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/blog?category=ivf_basics")
        assert res.status_code == 200
        json_data = res.json()
        assert len(json_data["data"]) == 1
        assert json_data["data"][0]["slug"] == "understanding-ivf-cycle"
        assert json_data["data"][0]["display_author"] == "Clinic medical team"
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_get_blog_post_by_slug_published():
    post = make_test_blog_post()
    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = post
    mock_db.execute.return_value = mock_result

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/blog/understanding-ivf-cycle")
        assert res.status_code == 200
        json_data = res.json()
        assert json_data["data"]["title"] == "Understanding the IVF Cycle: Step-by-Step Guide"
        assert json_data["data"]["status"] == "published"
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_get_blog_post_by_slug_not_found():
    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_result

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/blog/non-existent-article")
        assert res.status_code == 404
        assert "not found" in res.json()["detail"].lower()
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_create_blog_post_success(as_admin):
    mock_db = AsyncMock()
    mock_existing = MagicMock()
    mock_existing.scalar_one_or_none.return_value = None  # No duplicate slug

    # Post after refresh
    created_post = make_test_blog_post(
        slug="fertility-nutrition-tips",
        title="Top 5 Fertility Nutrition Tips",
        status="draft",
        published_at=None,
    )
    mock_fetch = MagicMock()
    mock_fetch.scalar_one.return_value = created_post

    mock_db.execute.side_effect = [mock_existing, mock_fetch]
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        payload = {
            "title": "Top 5 Fertility Nutrition Tips",
            "excerpt": "Evidence-based dietary advice for reproductive health.",
            "category": "fertility_wellness",
            "status": "draft",
        }
        res = client.post("/api/v1/blog", json=payload)
        assert res.status_code == 201
        json_data = res.json()
        assert json_data["data"]["title"] == "Top 5 Fertility Nutrition Tips"
        assert json_data["data"]["status"] == "draft"
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_update_blog_post_success(as_admin):
    post = make_test_blog_post(status="draft")
    mock_db = AsyncMock()
    mock_find = MagicMock()
    mock_find.scalar_one_or_none.return_value = post

    mock_fetch = MagicMock()
    mock_fetch.scalar_one.return_value = post

    mock_db.execute.side_effect = [mock_find, mock_fetch]
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        payload = {
            "title": "Updated Title: Preparing for IVF",
            "lock_version": 1,
        }
        res = client.patch(f"/api/v1/blog/{post.id}", json=payload)
        assert res.status_code == 200
        json_data = res.json()
        assert json_data["data"]["title"] == "Updated Title: Preparing for IVF"
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_update_blog_post_locking_conflict(as_admin):
    post = make_test_blog_post(lock_version=2)
    mock_db = AsyncMock()
    mock_find = MagicMock()
    mock_find.scalar_one_or_none.return_value = post
    mock_db.execute.return_value = mock_find

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        payload = {
            "title": "Stale Update Attempt",
            "lock_version": 1,  # Stale version
        }
        res = client.patch(f"/api/v1/blog/{post.id}", json=payload)
        assert res.status_code == 409
        assert "modified by another session" in res.json()["detail"]
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_publish_blog_post(as_admin):
    post = make_test_blog_post(status="draft", published_at=None)
    mock_db = AsyncMock()
    mock_find = MagicMock()
    mock_find.scalar_one_or_none.return_value = post
    mock_fetch = MagicMock()
    mock_fetch.scalar_one.return_value = post

    mock_db.execute.side_effect = [mock_find, mock_fetch]
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.post(f"/api/v1/blog/{post.id}/publish")
        assert res.status_code == 200
        json_data = res.json()
        assert json_data["data"]["status"] == "published"
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_delete_blog_post(as_admin):
    post = make_test_blog_post()
    mock_db = AsyncMock()
    mock_find = MagicMock()
    mock_find.scalar_one_or_none.return_value = post

    mock_db.execute.return_value = mock_find
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.delete(f"/api/v1/blog/{post.id}")
        assert res.status_code == 200
        assert post.deleted_at is not None
    finally:
        app.dependency_overrides.pop(get_db, None)


def _blog_slug_indexes() -> list[Index]:
    table = cast(Table, BlogPost.__table__)
    return [ix for ix in table.indexes if [c.name for c in ix.columns] == ["slug"]]


def test_blog_post_slug_has_one_unique_index():
    indexes = _blog_slug_indexes()
    assert len(indexes) == 1
    assert indexes[0].unique is True


def test_blog_post_slug_unique_index_ignores_soft_deleted_rows():
    (index,) = _blog_slug_indexes()
    sql = str(CreateIndex(index).compile(dialect=postgresql.dialect()))
    assert sql == (
        "CREATE UNIQUE INDEX uq_blog_posts_slug_active ON blog_posts (slug) "
        "WHERE deleted_at IS NULL"
    )


def test_blog_post_slug_column_is_not_fully_unique():
    table = cast(Table, BlogPost.__table__)
    assert not table.c.slug.unique


def test_create_published_blog_post_schedules_revalidation(as_admin, monkeypatch):
    tags_scheduled = []

    def fake_schedule(bt, tags):
        tags_scheduled.extend(tags)

    monkeypatch.setattr(revalidation, "schedule", fake_schedule)

    mock_db = AsyncMock()
    mock_exists = MagicMock()
    mock_exists.scalar_one_or_none.return_value = None
    mock_fetch = MagicMock()
    post = make_test_blog_post(slug="revalidated-guide", status="published")
    mock_fetch.scalar_one.return_value = post

    mock_db.execute.side_effect = [mock_exists, mock_fetch]
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        payload = {
            "title": "Revalidated Guide",
            "slug": "revalidated-guide",
            "content": {"type": "doc"},
            "status": "published",
        }
        res = client.post("/api/v1/blog", json=payload)
        assert res.status_code == 201
        assert "blog" in tags_scheduled
        assert "blog:revalidated-guide" in tags_scheduled
        assert "home" in tags_scheduled
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_create_draft_blog_post_does_not_schedule_revalidation(as_admin, monkeypatch):
    tags_scheduled = []

    def fake_schedule(bt, tags):
        tags_scheduled.extend(tags)

    monkeypatch.setattr(revalidation, "schedule", fake_schedule)

    mock_db = AsyncMock()
    mock_exists = MagicMock()
    mock_exists.scalar_one_or_none.return_value = None
    mock_fetch = MagicMock()
    post = make_test_blog_post(slug="draft-only-post", status="draft")
    mock_fetch.scalar_one.return_value = post

    mock_db.execute.side_effect = [mock_exists, mock_fetch]
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        payload = {
            "title": "Draft Only Post",
            "slug": "draft-only-post",
            "content": {"type": "doc"},
            "status": "draft",
        }
        res = client.post("/api/v1/blog", json=payload)
        assert res.status_code == 201
        assert len(tags_scheduled) == 0
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_publish_blog_post_schedules_revalidation(as_admin, monkeypatch):
    tags_scheduled = []

    def fake_schedule(bt, tags):
        tags_scheduled.extend(tags)

    monkeypatch.setattr(revalidation, "schedule", fake_schedule)

    post = make_test_blog_post(status="draft", published_at=None, slug="now-published")
    mock_db = AsyncMock()
    mock_find = MagicMock()
    mock_find.scalar_one_or_none.return_value = post
    mock_fetch = MagicMock()
    mock_fetch.scalar_one.return_value = post

    mock_db.execute.side_effect = [mock_find, mock_fetch]
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.post(f"/api/v1/blog/{post.id}/publish")
        assert res.status_code == 200
        assert "blog" in tags_scheduled
        assert "blog:now-published" in tags_scheduled
        assert "home" in tags_scheduled
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_update_blog_post_with_slug_change_schedules_revalidation_and_records_redirect(
    as_admin, monkeypatch
):
    tags_scheduled = []

    def fake_schedule(bt, tags):
        tags_scheduled.extend(tags)

    monkeypatch.setattr(revalidation, "schedule", fake_schedule)

    post = make_test_blog_post(slug="old-art-slug", status="published")
    mock_db = AsyncMock()

    async def fake_execute(stmt, *args, **kwargs):
        mock_res = MagicMock()
        stmt_str = str(stmt).lower()
        if "from blog_posts" in stmt_str:
            if "where blog_posts.slug ==" in stmt_str or "where blog_posts.slug =" in stmt_str:
                mock_res.scalar_one_or_none.return_value = None  # New slug check: free
            else:
                mock_res.scalar_one_or_none.return_value = post
                mock_res.scalar_one.return_value = post
        else:
            mock_res.scalar_one_or_none.return_value = None
        return mock_res

    mock_db.execute.side_effect = fake_execute
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        # Publishing a rename of a live post: the old address redirects to the new one
        res = client.patch(
            f"/api/v1/blog/{post.id}", json={"slug": "new-art-slug", "status": "published"}
        )
        assert res.status_code == 200
        assert "blog:new-art-slug" in tags_scheduled
        assert "blog:old-art-slug" in tags_scheduled
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_delete_published_blog_post_schedules_revalidation(as_admin, monkeypatch):
    tags_scheduled = []

    def fake_schedule(bt, tags):
        tags_scheduled.extend(tags)

    monkeypatch.setattr(revalidation, "schedule", fake_schedule)

    post = make_test_blog_post(slug="deleted-article", status="published")
    mock_db = AsyncMock()
    mock_find = MagicMock()
    mock_find.scalar_one_or_none.return_value = post

    mock_db.execute.return_value = mock_find
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.delete(f"/api/v1/blog/{post.id}")
        assert res.status_code == 200
        assert "blog:deleted-article" in tags_scheduled
        assert "home" in tags_scheduled
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_get_blog_post_by_slug_follows_slug_redirect():
    mock_db = AsyncMock()
    mock_find_old = MagicMock()
    mock_find_old.scalar_one_or_none.return_value = None

    redirect = SlugRedirect(
        id=uuid.uuid4(),
        entity_type="blog",
        old_slug="renamed-article",
        new_slug="latest-article",
    )
    mock_find_redirect = MagicMock()
    mock_find_redirect.scalar_one_or_none.return_value = redirect

    mock_db.execute.side_effect = [mock_find_old, mock_find_redirect]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/blog/renamed-article", follow_redirects=False)
        assert res.status_code == 307
        assert res.headers["location"] == "/api/v1/blog/latest-article"
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_get_blog_post_by_slug_draft_returns_404_even_with_include_drafts():
    """Drafts must NEVER be accessible via public GET /api/v1/blog/{slug}."""
    log_in(None)
    mock_db = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_res

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/blog/draft-slug?include_drafts=true")
        assert res.status_code == 404
        assert "not found" in res.json()["detail"].lower()
    finally:
        app.dependency_overrides.pop(get_db, None)


ADMIN_BLOG_ROUTES = [
    ("GET", "/api/v1/blog/admin"),
    ("GET", "/api/v1/blog/admin/{id}"),
    ("POST", "/api/v1/blog"),
    ("PATCH", "/api/v1/blog/{id}"),
    ("POST", "/api/v1/blog/{id}/publish"),
    ("DELETE", "/api/v1/blog/{id}"),
]


@pytest.mark.parametrize(("method", "path"), ADMIN_BLOG_ROUTES)
def test_admin_blog_routes_need_login(method, path):
    log_in(None)
    url = path.replace("{id}", str(uuid.uuid4()))
    res = TestClient(app).request(method, url, json={})
    assert res.status_code == 401


@pytest.mark.parametrize(("method", "path"), ADMIN_BLOG_ROUTES)
def test_admin_blog_routes_reject_roles_without_content_access(method, path):
    log_in("enquiry_handler")
    url = path.replace("{id}", str(uuid.uuid4()))
    res = TestClient(app).request(method, url, json={})
    assert res.status_code == 403


def test_admin_list_blog_posts_includes_drafts(as_admin):
    draft_post = make_test_blog_post(status="draft")
    mock_db = AsyncMock()
    mock_count = MagicMock()
    mock_count.scalar.return_value = 1
    mock_result = MagicMock()
    mock_result.scalars.return_value.all.return_value = [draft_post]
    mock_db.execute.side_effect = [mock_count, mock_result]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/blog/admin?status=all")
        assert res.status_code == 200
        json_data = res.json()
        assert len(json_data["data"]) == 1
        assert json_data["data"][0]["status"] == "draft"
    finally:
        app.dependency_overrides.pop(get_db, None)


# --- Drafts of live posts and the admin preview -----------------------------------------


@pytest.fixture(autouse=True)
def forget_fake_db():
    yield
    app.dependency_overrides.pop(get_db, None)


@pytest.fixture
def refreshed(monkeypatch):
    """The public cache tags refreshed during the request."""
    tags: list[str] = []
    monkeypatch.setattr(revalidation, "schedule", lambda _bt, new: tags.extend(new))
    return tags


def _office(post: BlogPost | None) -> AsyncMock:
    """A fake database holding `post`; every other article address is free."""

    async def execute(stmt, *args, **kwargs):
        res = MagicMock()
        sql = str(stmt).lower()
        found = post if "from blog_posts" in sql and "blog_posts.title" in sql else None
        res.scalar_one_or_none.return_value = found
        res.scalar_one.return_value = found
        return res

    db = AsyncMock()
    db.add = MagicMock()
    db.execute.side_effect = execute
    app.dependency_overrides[get_db] = lambda: db
    return db


LIVE_WITH_EDITS = {"pending_changes": {"title": "New title"}, "title": "Live title"}


@pytest.mark.parametrize("slug", ["preview", "admin"])
def test_reserved_addresses_are_refused_for_new_posts(as_admin, slug):
    db = _office(None)
    res = TestClient(app).post("/api/v1/blog", json={"title": "Some article", "slug": slug})
    assert res.status_code == 422
    assert "reserved" in res.json()["detail"]
    db.add.assert_not_called()


@pytest.mark.parametrize("slug", ["preview", "admin"])
def test_reserved_addresses_are_refused_when_renaming(as_admin, slug):
    post = make_test_blog_post(status="draft")
    _office(post)
    res = TestClient(app).patch(f"/api/v1/blog/{post.id}", json={"slug": slug, "lock_version": 1})
    assert res.status_code == 422
    assert post.slug == "understanding-ivf-cycle"


def test_save_draft_on_a_live_post_keeps_it_live(as_admin, refreshed):
    post = make_test_blog_post(title="Live title")
    _office(post)
    res = TestClient(app).patch(
        f"/api/v1/blog/{post.id}", json={"title": "New title", "status": "draft", "lock_version": 1}
    )
    assert res.status_code == 200, res.text
    assert (post.status, post.title) == ("published", "Live title")
    assert post.pending_changes == {"title": "New title"}
    assert refreshed == []  # nothing changed on the public site
    data = res.json()["data"]
    assert (data["title"], data["has_pending_changes"]) == ("New title", True)


def test_publish_applies_the_waiting_edits(as_admin, refreshed):
    post = make_test_blog_post(**LIVE_WITH_EDITS)
    _office(post)
    res = TestClient(app).post(f"/api/v1/blog/{post.id}/publish")
    assert res.status_code == 200, res.text
    assert (post.title, post.pending_changes) == ("New title", None)
    assert "blog:understanding-ivf-cycle" in refreshed
    assert res.json()["data"]["has_pending_changes"] is False


def test_public_page_shows_the_live_text_until_published():
    log_in(None)
    post = make_test_blog_post(**LIVE_WITH_EDITS)
    _office(post)
    data = TestClient(app).get(f"/api/v1/blog/{post.slug}").json()["data"]
    assert data["title"] == "Live title"
    assert "pending_changes" not in data and "has_pending_changes" not in data


def test_admin_view_shows_the_waiting_edits(as_admin):
    post = make_test_blog_post(**LIVE_WITH_EDITS)
    _office(post)
    data = TestClient(app).get(f"/api/v1/blog/admin/{post.id}").json()["data"]
    assert (data["title"], data["status"], data["has_pending_changes"]) == (
        "New title",
        "published",
        True,
    )


@pytest.mark.parametrize("step", ["create", "edit", "publish"])
@pytest.mark.parametrize("kind", ["image", "document"])
def test_the_cover_must_be_an_image_from_the_library(as_admin, step, kind):
    """An image is accepted at every step; a PDF is refused and nothing is saved."""
    media = library_file(kind)
    post = make_test_blog_post(status="draft", published_at=None, cover_media_id=media.id)
    db = _office(post)
    db.get.return_value = media
    client = TestClient(app)

    if step == "create":
        res = client.post("/api/v1/blog", json={"title": "New", "cover_media_id": str(media.id)})
    elif step == "edit":
        res = client.patch(
            f"/api/v1/blog/{post.id}", json={"cover_media_id": str(media.id), "lock_version": 1}
        )
    else:
        res = client.post(f"/api/v1/blog/{post.id}/publish")

    if kind == "image":
        assert res.status_code in (200, 201), res.text
    else:
        assert res.status_code == 422
        assert res.json()["detail"] == IMAGE_ONLY
        db.commit.assert_not_awaited()


def test_admin_get_blog_post_by_id(as_admin):
    draft_post = make_test_blog_post(status="draft")
    mock_db = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = draft_post
    mock_db.execute.return_value = mock_res

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get(f"/api/v1/blog/admin/{draft_post.id}")
        assert res.status_code == 200
        assert res.json()["data"]["status"] == "draft"
        assert res.json()["data"]["id"] == str(draft_post.id)
    finally:
        app.dependency_overrides.pop(get_db, None)
