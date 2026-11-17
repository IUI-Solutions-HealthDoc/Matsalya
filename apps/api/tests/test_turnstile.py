from unittest.mock import AsyncMock, patch

import pytest
from httpx import HTTPError, Response

from app.core.config import settings
from app.services.turnstile import verify_turnstile_token


@pytest.mark.asyncio
async def test_turnstile_verify_in_dev_without_token_passes():
    with patch.object(settings, "ENVIRONMENT", "development"):
        result = await verify_turnstile_token(None)
        assert result is True

        result_empty = await verify_turnstile_token("   ")
        assert result_empty is True


@pytest.mark.asyncio
async def test_turnstile_verify_in_dev_with_mock_tokens():
    with patch.object(settings, "ENVIRONMENT", "development"):
        assert await verify_turnstile_token("mock-turnstile-token") is True
        assert await verify_turnstile_token("valid-turnstile-token") is True
        assert await verify_turnstile_token("invalid-turnstile-token") is False


@pytest.mark.asyncio
async def test_turnstile_verify_in_prod_without_token_fails():
    with patch.object(settings, "ENVIRONMENT", "production"):
        assert await verify_turnstile_token(None) is False
        assert await verify_turnstile_token("") is False


@pytest.mark.asyncio
async def test_turnstile_verify_in_prod_valid_token():
    mock_post = AsyncMock(return_value=Response(200, json={"success": True}))
    with (
        patch.object(settings, "ENVIRONMENT", "production"),
        patch("httpx.AsyncClient.post", mock_post),
    ):
        result = await verify_turnstile_token("real-token-abc", client_ip="1.2.3.4")
        assert result is True


@pytest.mark.asyncio
async def test_turnstile_verify_in_prod_invalid_token():
    mock_post = AsyncMock(
        return_value=Response(
            200, json={"success": False, "error-codes": ["invalid-input-response"]}
        )
    )
    with (
        patch.object(settings, "ENVIRONMENT", "production"),
        patch("httpx.AsyncClient.post", mock_post),
    ):
        result = await verify_turnstile_token("bad-token", client_ip="1.2.3.4")
        assert result is False


@pytest.mark.asyncio
async def test_turnstile_verify_in_prod_network_error():
    mock_post = AsyncMock(side_effect=HTTPError("Connection failed"))
    with (
        patch.object(settings, "ENVIRONMENT", "production"),
        patch("httpx.AsyncClient.post", mock_post),
    ):
        result = await verify_turnstile_token("any-token", client_ip="1.2.3.4")
        assert result is False
