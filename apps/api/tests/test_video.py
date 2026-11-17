"""Tests for hiding story videos that were removed from YouTube or Vimeo (spec §9.5)."""

import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app
from app.models.success_story import SuccessStory
from app.services import video


def fake_client(status_code: int | None = None, error: Exception | None = None) -> MagicMock:
    """An httpx.AsyncClient stand-in whose get() answers with this status, or raises."""
    client = MagicMock()
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=False)
    if error:
        client.get = AsyncMock(side_effect=error)
    else:
        client.get = AsyncMock(return_value=httpx.Response(status_code))
    return client


async def check(url: str, client: MagicMock) -> bool:
    with patch("app.services.video.httpx.AsyncClient", return_value=client):
        return await video.video_available(url)


# ------------------------------------------------------------------------------
# 1. The oEmbed check
# ------------------------------------------------------------------------------


@pytest.mark.parametrize("status_code", [404, 401, 403])
async def test_removed_or_private_video_is_unavailable(status_code):
    assert await check("https://youtu.be/abc123", fake_client(status_code)) is False


async def test_existing_video_is_available():
    assert await check("https://www.youtube.com/watch?v=abc123", fake_client(200)) is True


@pytest.mark.parametrize(
    "client",
    [
        fake_client(500),
        fake_client(429),
        fake_client(error=httpx.ConnectTimeout("slow")),
        fake_client(error=httpx.ConnectError("offline")),
    ],
)
async def test_an_outage_never_hides_the_video(client):
    assert await check("https://youtu.be/abc123", client) is True


@pytest.mark.parametrize(
    ("url", "endpoint"),
    [
        ("https://youtu.be/abc123", "https://www.youtube.com/oembed"),
        ("https://m.youtube.com/watch?v=abc123", "https://www.youtube.com/oembed"),
        ("https://www.youtube.com/shorts/abc123", "https://www.youtube.com/oembed"),
        ("https://vimeo.com/76979871", "https://vimeo.com/api/oembed.json"),
    ],
)
async def test_asks_the_right_host(url, endpoint):
    client = fake_client(200)

    await check(url, client)

    client.get.assert_awaited_once_with(endpoint, params={"url": url, "format": "json"})


async def test_other_hosts_are_not_checked():
    client = fake_client(404)

    assert await check("https://example.com/video.mp4", client) is True
    client.get.assert_not_awaited()


# ------------------------------------------------------------------------------
# 2. The story page leaves a removed video out
# ------------------------------------------------------------------------------


def get_story_with_video(available: bool) -> dict:
    now = datetime.now(UTC)
    story = SuccessStory(
        id=uuid.uuid4(),
        slug="meera-and-arjun",
        title="Meera & Arjun",
        is_featured=False,
        video_url="https://youtu.be/abc123",
        published_at=now,
        updated_at=now,
        featured_media=None,
        treatment=None,
    )
    db = AsyncMock()
    found = MagicMock()
    found.scalar_one_or_none.return_value = story
    db.execute.return_value = found
    app.dependency_overrides[get_db] = lambda: db
    try:
        # Overrides the conftest default ("available") for this request
        with patch("app.api.v1.stories.video_available", AsyncMock(return_value=available)):
            response = TestClient(app).get("/api/v1/stories/meera-and-arjun")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    return response.json()["data"]


def test_story_keeps_an_available_video():
    assert get_story_with_video(available=True)["video_url"] == "https://youtu.be/abc123"


def test_story_hides_a_removed_video():
    assert get_story_with_video(available=False)["video_url"] is None
