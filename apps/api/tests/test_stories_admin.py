"""Tests for admin story management: guard, create, edit (draft vs live), publish, delete."""

import uuid
from datetime import UTC, date, datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.auth import get_current_user
from app.core.database import get_db
from app.main import app
from app.models.success_story import SuccessStory
from app.models.user import User
from app.schemas.success_story import StoryCreate, StoryUpdate
from app.services import stories as service
from tests.helpers import IMAGE_ONLY, library_file

ANY_ID = uuid.uuid4()
ADMIN_ROUTES = [
    ("GET", "/api/v1/stories/admin"),
    ("GET", f"/api/v1/stories/admin/{ANY_ID}"),
    ("POST", "/api/v1/stories"),
    ("PATCH", f"/api/v1/stories/{ANY_ID}"),
    ("POST", f"/api/v1/stories/{ANY_ID}/publish"),
    ("DELETE", f"/api/v1/stories/{ANY_ID}"),
]
STORY_TEXT = {
    "type": "doc",
    "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Our story"}]}],
}


def make_story(**overrides) -> SuccessStory:
    now = datetime.now(UTC)
    fields = {
        "id": uuid.uuid4(),
        "slug": "meera-and-arjun",
        "title": "Meera and Arjun's journey",
        "patient_names": "Meera & Arjun",
        "content": STORY_TEXT,
        "treatment_id": None,
        "featured_media_id": None,
        "video_url": None,
        "is_featured": False,
        "consent_obtained": True,
        "consent_date": date(2026, 1, 1),
        "consent_note": "Signed form on file",
        "status": "draft",
        "published_at": None,
        "pending_changes": None,
        "lock_version": 3,
        "created_at": now,
        "updated_at": now,
    }
    fields.update(overrides)
    return SuccessStory(**fields)


def make_db(slug_taken: bool = False) -> AsyncMock:
    """A fake session. db.scalar answers the slug check (and any reference lookups)."""
    db = AsyncMock()
    db.add = MagicMock()
    db.scalar.return_value = uuid.uuid4() if slug_taken else None
    return db


async def assert_http_error(coro, status_code: int) -> None:
    with pytest.raises(HTTPException) as error:
        await coro
    assert error.value.status_code == status_code


# ------------------------------------------------------------------------------
# 1. Admin-only routes
# ------------------------------------------------------------------------------


@pytest.mark.parametrize(("method", "url"), ADMIN_ROUTES)
def test_admin_routes_reject_anonymous_requests(method, url):
    app.dependency_overrides[get_db] = lambda: AsyncMock()
    try:
        response = TestClient(app).request(method, url)
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401


@pytest.mark.parametrize(("method", "url"), ADMIN_ROUTES)
def test_admin_routes_reject_roles_without_content_access(method, url):
    editor = User(id=uuid.uuid4(), email="e@matsalya.com", role="enquiry_handler", is_active=True)
    app.dependency_overrides[get_db] = lambda: AsyncMock()
    app.dependency_overrides[get_current_user] = lambda: editor
    try:
        response = TestClient(app).request(method, url)
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403


def test_admin_list_is_not_read_as_a_story_slug():
    # /admin must be matched before the public /{slug} route
    admin = User(id=uuid.uuid4(), email="a@matsalya.com", role="admin", is_active=True)
    db = AsyncMock()
    result = MagicMock()
    result.scalars.return_value.all.return_value = [make_story()]
    db.execute.return_value = result
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: admin
    try:
        response = TestClient(app).get("/api/v1/stories/admin")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["data"][0]["consent_obtained"] is True


# ------------------------------------------------------------------------------
# 2. Input rules
# ------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "url",
    [
        "https://www.youtube.com/watch?v=abc",
        "https://youtu.be/abc",
        "https://m.youtube.com/watch?v=abc",
        "https://vimeo.com/12345",
    ],
)
def test_video_link_accepts_youtube_and_vimeo(url):
    assert StoryCreate(title="A story", video_url=url).video_url == url


@pytest.mark.parametrize(
    "url", ["https://evil.com/video", "javascript:alert(1)", "ftp://youtube.com/x", "not a url"]
)
def test_video_link_rejects_other_sites(url):
    with pytest.raises(ValidationError):
        StoryCreate(title="A story", video_url=url)


@pytest.mark.parametrize("slug", ["Has Spaces", "UPPER", "trailing-", "-leading", "a--b"])
def test_slug_must_be_lowercase_words_with_hyphens(slug):
    with pytest.raises(ValidationError):
        StoryCreate(title="A story", slug=slug)


@pytest.mark.parametrize("field", ["title", "slug", "is_featured", "consent_obtained"])
def test_update_cannot_empty_required_fields(field):
    with pytest.raises(ValidationError):
        StoryUpdate(lock_version=1, **{field: None})


# ------------------------------------------------------------------------------
# 3. Create
# ------------------------------------------------------------------------------


async def test_create_saves_a_draft_with_slug_from_title():
    db = make_db()

    story = await service.create_story(db, StoryCreate(title="Priya's Second Chance!"))

    assert story.status == "draft"
    assert story.slug == "priya-s-second-chance"
    db.add.assert_called_once_with(story)
    db.commit.assert_awaited_once()


async def test_create_refuses_a_slug_already_in_use():
    db = make_db(slug_taken=True)

    await assert_http_error(service.create_story(db, StoryCreate(title="Taken")), 409)
    db.commit.assert_not_awaited()


async def test_create_refuses_unknown_treatment():
    db = make_db()  # db.scalar returns None: the treatment isn't found

    story_in = StoryCreate(title="A story", treatment_id=uuid.uuid4())

    await assert_http_error(service.create_story(db, story_in), 422)


# ------------------------------------------------------------------------------
# 4. Edit: drafts change in place, live stories keep edits pending
# ------------------------------------------------------------------------------


async def test_edit_draft_changes_fields_directly():
    story = make_story(status="draft")

    await service.update_story(make_db(), story, StoryUpdate(lock_version=3, title="New"))

    assert story.title == "New"
    assert story.pending_changes is None
    assert story.lock_version == 4


async def test_edit_live_story_keeps_public_title_until_publish():
    story = make_story(status="published")
    treatment_id = uuid.uuid4()
    db = make_db()
    db.scalar.side_effect = [treatment_id]  # the treatment lookup finds it

    edit = StoryUpdate(lock_version=3, title="New title", treatment_id=treatment_id)
    await service.update_story(db, story, edit)

    assert story.title == "Meera and Arjun's journey"  # live value unchanged
    assert story.pending_changes == {"title": "New title", "treatment_id": str(treatment_id)}
    assert service.draft_values(story)["title"] == "New title"  # what the admin sees
    assert service.draft_values(story)["treatment_id"] == treatment_id  # typed again


async def test_edit_live_story_saves_consent_directly():
    story = make_story(status="published")

    public_changed = await service.update_story(
        make_db(), story, StoryUpdate(lock_version=3, consent_obtained=False)
    )

    assert story.consent_obtained is False  # internal record, not a pending edit
    assert story.pending_changes is None
    assert public_changed is True  # the story must drop off the public site now


async def test_edit_refuses_out_of_date_lock_version():
    story = make_story()
    db = make_db()

    await assert_http_error(
        service.update_story(db, story, StoryUpdate(lock_version=2, title="x")), 409
    )
    assert story.title == "Meera and Arjun's journey"
    db.commit.assert_not_awaited()


async def test_edit_refuses_slug_used_by_another_story():
    story = make_story()

    edit = StoryUpdate(lock_version=3, slug="taken")

    await assert_http_error(service.update_story(make_db(slug_taken=True), story, edit), 409)


# ------------------------------------------------------------------------------
# 5. Publish
# ------------------------------------------------------------------------------


async def test_publish_refused_without_consent():
    story = make_story(consent_obtained=False)
    db = make_db()

    await assert_http_error(service.publish_story(db, story, lock_version=3), 422)
    assert story.status == "draft"
    db.commit.assert_not_awaited()


@pytest.mark.parametrize(
    "content",
    [
        None,
        {"type": "doc", "content": []},
        {"type": "doc", "content": [{"type": "paragraph"}]},
        {
            "type": "doc",
            "content": [{"type": "paragraph", "content": [{"type": "text", "text": "  "}]}],
        },
    ],
)
async def test_publish_refused_without_story_text(content):
    story = make_story(content=content)
    db = make_db()

    await assert_http_error(service.publish_story(db, story, lock_version=3), 422)
    assert story.status == "draft"
    db.commit.assert_not_awaited()


async def test_publish_refused_when_pending_edit_empties_the_text():
    story = make_story(status="published", pending_changes={"content": None})

    await assert_http_error(service.publish_story(make_db(), story, lock_version=3), 422)
    assert story.content == STORY_TEXT  # the live story is untouched


async def test_publish_makes_draft_live():
    story = make_story(status="draft")

    await service.publish_story(make_db(), story, lock_version=3)

    assert story.status == "published"
    assert story.published_at is not None
    assert story.lock_version == 4


async def test_publish_merges_pending_edits():
    first_published = datetime(2026, 1, 1, tzinfo=UTC)
    story = make_story(
        status="published",
        published_at=first_published,
        pending_changes={"title": "Edited title", "is_featured": True},
    )

    await service.publish_story(make_db(), story, lock_version=3)

    assert story.title == "Edited title"
    assert story.is_featured is True
    assert story.pending_changes is None
    assert story.published_at == first_published  # first publish date is kept


async def test_publishing_a_new_address_for_a_live_story_redirects_the_old_one():
    story = make_story(status="published", pending_changes={"slug": "new-address"})
    old_slug = story.slug
    db = make_db()

    with patch.object(service, "record_slug_redirect", AsyncMock()) as record:
        await service.publish_story(db, story, lock_version=3)

    record.assert_awaited_once_with(db, "story", old_slug, "new-address")
    assert story.slug == "new-address"


async def test_a_draft_story_never_had_a_public_address_to_redirect():
    story = make_story(status="draft")

    with patch.object(service, "record_slug_redirect", AsyncMock()) as record:
        await service.publish_story(make_db(), story, lock_version=3)

    record.assert_not_awaited()


async def test_publish_refuses_out_of_date_lock_version():
    await assert_http_error(service.publish_story(make_db(), make_story(), lock_version=1), 409)


def test_publish_endpoint_refreshes_public_pages():
    admin = User(id=uuid.uuid4(), email="a@matsalya.com", role="admin", is_active=True)
    story = make_story()
    db = make_db()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: admin
    try:
        with (
            patch.object(service, "get_story", AsyncMock(return_value=story)),
            patch("app.api.v1.stories.revalidation.schedule") as schedule,
        ):
            response = TestClient(app).post(
                f"/api/v1/stories/{story.id}/publish", json={"lock_version": 3}
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["data"]["status"] == "published"
    schedule.assert_called_once()
    assert schedule.call_args.args[1] == ["stories", "home"]


# ------------------------------------------------------------------------------
# 6. Delete
# ------------------------------------------------------------------------------


async def test_delete_soft_deletes_and_reports_live_stories():
    story = make_story(status="published")

    was_public = await service.delete_story(make_db(), story)

    assert story.deleted_at is not None
    assert was_public is True


async def test_delete_lets_go_of_the_image():
    story = make_story(featured_media_id=uuid.uuid4(), pending_changes={"title": "Edit"})

    await service.delete_story(make_db(), story)

    assert story.featured_media_id is None  # the media library can now delete it
    assert story.pending_changes is None


async def test_publish_refused_when_pending_image_was_deleted():
    story = make_story(status="published", pending_changes={"featured_media_id": str(uuid.uuid4())})
    db = make_db()
    db.get.return_value = None  # the image is gone from the media library

    await assert_http_error(service.publish_story(db, story, lock_version=3), 422)
    assert story.featured_media_id is None  # live story untouched
    db.commit.assert_not_awaited()


@pytest.mark.parametrize("step", ["create", "edit", "publish"])
@pytest.mark.parametrize("kind", ["image", "document"])
async def test_the_main_image_must_be_an_image_from_the_library(step, kind):
    """An image is accepted at every step; a PDF is refused and nothing is saved."""
    media = library_file(kind)
    db = make_db()
    db.get.return_value = media
    story = make_story(featured_media_id=media.id)
    steps = {
        "create": lambda: service.create_story(
            db, StoryCreate(title="A story", featured_media_id=media.id)
        ),
        "edit": lambda: service.update_story(
            db, story, StoryUpdate(lock_version=3, featured_media_id=media.id)
        ),
        "publish": lambda: service.publish_story(db, story, lock_version=3),
    }

    if kind == "image":
        await steps[step]()
        db.commit.assert_awaited_once()
        return
    with pytest.raises(HTTPException) as error:
        await steps[step]()
    assert (error.value.status_code, error.value.detail) == (422, IMAGE_ONLY)
    db.commit.assert_not_awaited()


async def test_deleting_a_draft_needs_no_public_refresh():
    assert await service.delete_story(make_db(), make_story(status="draft")) is False


# ------------------------------------------------------------------------------
# 7. Admin view
# ------------------------------------------------------------------------------


def test_admin_list_item_shows_pending_edits():
    story = make_story(status="published", pending_changes={"title": "Draft title"})

    item = service.to_list_item(story)

    assert item.title == "Draft title"
    assert item.has_pending_changes is True
    assert item.consent_obtained is True


@pytest.mark.parametrize("slug", ["preview", "admin"])
async def test_reserved_addresses_are_refused(slug):
    # /success-stories/preview/[id] is the admin preview page
    db = make_db()

    await assert_http_error(service.create_story(db, StoryCreate(title="A story", slug=slug)), 422)
    db.commit.assert_not_awaited()
