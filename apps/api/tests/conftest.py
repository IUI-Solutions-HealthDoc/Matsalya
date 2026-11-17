from unittest.mock import AsyncMock, patch

import pytest


@pytest.fixture(autouse=True)
def videos_are_available():
    """Tests never call YouTube or Vimeo: the story endpoint's video check says "available".
    tests/test_video.py tests the check itself with a fake HTTP client."""
    with patch("app.api.v1.stories.video_available", AsyncMock(return_value=True)) as check:
        yield check
