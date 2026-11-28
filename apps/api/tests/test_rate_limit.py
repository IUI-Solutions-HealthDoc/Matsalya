from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException, Request, status
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import enforce_rate_limit, get_client_ip
from app.main import app
from app.models.rate_limit_bucket import RateLimitBucket


def test_get_client_ip_trusted_cf_connecting_ip(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", True)
    monkeypatch.setattr(settings, "TRUSTED_PROXY_CIDRS", ["10.0.0.0/8"])
    scope = {
        "type": "http",
        "headers": [(b"cf-connecting-ip", b"203.0.113.195")],
        "client": ("10.0.0.1", 12345),
    }
    request = Request(scope)
    assert get_client_ip(request) == "203.0.113.195"


def test_get_client_ip_trusted_x_forwarded_for(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", True)
    monkeypatch.setattr(settings, "TRUSTED_PROXY_CIDRS", ["10.0.0.0/8"])
    scope = {
        "type": "http",
        "headers": [(b"x-forwarded-for", b"1.2.3.4, 198.51.100.5, 10.0.0.1")],
        "client": ("10.0.0.1", 12345),
    }
    request = Request(scope)
    assert get_client_ip(request) == "198.51.100.5"


def test_get_client_ip_spoofed_header_from_untrusted_peer_ignored(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", True)
    monkeypatch.setattr(settings, "TRUSTED_PROXY_CIDRS", ["10.0.0.0/8"])
    scope = {
        "type": "http",
        "headers": [
            (b"cf-connecting-ip", b"203.0.113.195"),
            (b"x-forwarded-for", b"198.51.100.5"),
        ],
        "client": ("198.51.100.99", 54321),
    }
    request = Request(scope)
    assert get_client_ip(request) == "198.51.100.99"


def test_production_rejects_default_secrets():
    from app.core.config import Settings

    with pytest.raises(ValueError, match="JWT_SECRET"):
        Settings(_env_file=None, ENVIRONMENT="production")


def test_get_client_ip_untrusted_ignores_headers(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", False)
    scope = {
        "type": "http",
        "headers": [
            (b"cf-connecting-ip", b"203.0.113.195"),
            (b"x-forwarded-for", b"198.51.100.5"),
        ],
        "client": ("192.168.1.100", 54321),
    }
    request = Request(scope)
    assert get_client_ip(request) == "192.168.1.100"


def test_get_client_ip_fallback_to_default(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", False)
    scope = {"type": "http", "headers": [], "client": None}
    request = Request(scope)
    assert get_client_ip(request) == "127.0.0.1"


@pytest.mark.asyncio
async def test_enforce_rate_limit_first_request_creates_bucket():
    mock_db = AsyncMock()
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_scalar

    await enforce_rate_limit(mock_db, key="test:key", limit=5, window_seconds=60)

    assert mock_db.add.called
    assert mock_db.commit.called
    added_bucket = mock_db.add.call_args[0][0]
    assert added_bucket.key == "test:key"
    assert added_bucket.count == 1


@pytest.mark.asyncio
async def test_enforce_rate_limit_increments_within_limit():
    mock_db = AsyncMock()
    bucket = RateLimitBucket(
        key="test:key",
        count=3,
        window_start=datetime.now(UTC),
    )
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = bucket
    mock_db.execute.return_value = mock_scalar

    await enforce_rate_limit(mock_db, key="test:key", limit=5, window_seconds=60)

    assert bucket.count == 4
    assert mock_db.commit.called


@pytest.mark.asyncio
async def test_enforce_rate_limit_exceeded_raises_429():
    mock_db = AsyncMock()
    bucket = RateLimitBucket(
        key="test:key",
        count=5,
        window_start=datetime.now(UTC),
    )
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = bucket
    mock_db.execute.return_value = mock_scalar

    with pytest.raises(HTTPException) as exc_info:
        await enforce_rate_limit(mock_db, key="test:key", limit=5, window_seconds=60)

    assert exc_info.value.status_code == status.HTTP_429_TOO_MANY_REQUESTS
    assert "Too many requests" in exc_info.value.detail


@pytest.mark.asyncio
async def test_enforce_rate_limit_window_expired_resets():
    mock_db = AsyncMock()
    expired_time = datetime.now(UTC) - timedelta(seconds=120)
    bucket = RateLimitBucket(
        key="test:key",
        count=5,
        window_start=expired_time,
    )
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = bucket
    mock_db.execute.return_value = mock_scalar

    await enforce_rate_limit(mock_db, key="test:key", limit=5, window_seconds=60)

    assert bucket.count == 1
    assert bucket.window_start > expired_time
    assert mock_db.commit.called


def test_call_click_rate_limit_exceeded():
    mock_db = AsyncMock()
    bucket = RateLimitBucket(
        key="call_click:127.0.0.1",
        count=20,
        window_start=datetime.now(UTC),
    )
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = bucket
    mock_db.execute.return_value = mock_scalar

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        payload = {
            "channel": "phone_call",
            "source_page": "homepage",
            "treatment_slug": "ivf-icsi",
        }
        response = client.post("/api/v1/events/call-click", json=payload)
        assert response.status_code == 429
        assert "Too many requests" in response.json()["detail"]
    finally:
        app.dependency_overrides.pop(get_db, None)
