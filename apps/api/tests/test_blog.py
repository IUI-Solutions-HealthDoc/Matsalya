import uuid
from datetime import UTC, datetime
from typing import cast
from unittest.mock import AsyncMock, MagicMock

from fastapi.testclient import TestClient
from sqlalchemy import Index, Table
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateIndex

from app.core.database import get_db
from app.main import app
from app.models.blog_post import BlogPost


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


def test_create_blog_post_success():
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


def test_update_blog_post_success():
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


def test_update_blog_post_locking_conflict():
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


def test_publish_blog_post():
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


def test_delete_blog_post():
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
