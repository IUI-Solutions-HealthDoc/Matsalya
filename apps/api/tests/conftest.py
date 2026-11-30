from unittest.mock import AsyncMock, patch

import pytest
from starlette.testclient import TestClient

from app.core.config import settings


@pytest.fixture(autouse=True)
def requests_come_from_our_website(monkeypatch):
    """Like a browser on our site, test clients label requests with our website's Origin (the CSRF
    check needs it). tests/test_csrf.py sends other labels, or none, on purpose."""
    original = TestClient.__init__

    def with_origin(self, *args, headers=None, **kwargs):
        ours = {"origin": settings.ALLOWED_ORIGINS[0]}
        original(self, *args, headers={**ours, **(headers or {})}, **kwargs)

    monkeypatch.setattr(TestClient, "__init__", with_origin)


@pytest.fixture(autouse=True)
def videos_are_available():
    """Tests never call YouTube or Vimeo: the story endpoint's video check says "available".
    tests/test_video.py tests the check itself with a fake HTTP client."""
    with patch("app.api.v1.stories.video_available", AsyncMock(return_value=True)) as check:
        yield check
