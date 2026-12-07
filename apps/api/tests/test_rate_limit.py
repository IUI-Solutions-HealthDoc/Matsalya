import asyncio
import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException, Request, status
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, text
from sqlalchemy.dialects import postgresql
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.cli import purge_expired_enquiries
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


# --- The limiter: one statement that creates or adds to the counter ----------------------


def _counting_db(count: int) -> AsyncMock:
    """A fake database whose counter comes back as `count` after this request."""
    db = AsyncMock()
    result = MagicMock()
    result.scalar_one.return_value = count
    db.execute.return_value = result
    return db


async def test_the_counter_is_created_or_increased_in_one_statement():
    db = _counting_db(1)
    await enforce_rate_limit(db, key="test:key", limit=5, window_seconds=60)

    db.add.assert_not_called()  # no "look up, then add" that two requests could both do
    assert db.execute.await_count == 1
    sql = str(db.execute.call_args.args[0].compile(dialect=postgresql.dialect()))
    assert "ON CONFLICT (key) DO UPDATE" in sql
    assert "RETURNING rate_limit_buckets.count" in sql
    db.commit.assert_awaited_once()


@pytest.mark.parametrize("count", [1, 4, 5])
async def test_requests_up_to_the_limit_are_allowed(count):
    await enforce_rate_limit(_counting_db(count), key="test:key", limit=5, window_seconds=60)


async def test_the_request_after_the_limit_gets_429():
    with pytest.raises(HTTPException) as exc_info:
        await enforce_rate_limit(_counting_db(6), key="test:key", limit=5, window_seconds=60)

    assert exc_info.value.status_code == status.HTTP_429_TOO_MANY_REQUESTS
    assert "Too many requests" in exc_info.value.detail


# --- The same limiter on the real local Postgres -----------------------------------------


@pytest.fixture
async def postgres():
    """Sessions on the local Postgres (own engine, so it belongs to this test's event loop)."""
    engine = create_async_engine(settings.DATABASE_URL, poolclass=NullPool)
    try:
        async with engine.connect() as conn:
            await conn.execute(text("select 1 from rate_limit_buckets limit 1"))
    except Exception:  # noqa: BLE001 - no database here (e.g. CI): skip, don't fail
        await engine.dispose()
        pytest.skip("local Postgres not reachable")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    key = f"test-rate-limit:{uuid.uuid4()}"
    yield sessions, key
    async with sessions() as db:
        await db.execute(delete(RateLimitBucket).where(RateLimitBucket.key == key))
        await db.commit()
    await engine.dispose()


async def _count(sessions, key: str) -> int:
    async with sessions() as db:
        return await db.scalar(select(RateLimitBucket.count).where(RateLimitBucket.key == key))


async def _one_request(sessions, key: str) -> int:
    async with sessions() as db:
        try:
            await enforce_rate_limit(db, key=key, limit=5, window_seconds=600)
            return 200
        except HTTPException as refused:
            return refused.status_code


@pytest.mark.needs_postgres
async def test_requests_at_the_same_moment_never_crash_and_all_count(postgres):
    sessions, key = postgres
    answers = await asyncio.gather(*[_one_request(sessions, key) for _ in range(8)])

    assert sorted(answers) == [200] * 5 + [429] * 3  # exactly the limit gets through
    assert await _count(sessions, key) == 8


@pytest.mark.needs_postgres
async def test_a_finished_window_starts_counting_again(postgres):
    sessions, key = postgres
    async with sessions() as db:
        old = datetime.now(UTC) - timedelta(hours=1)
        db.add(RateLimitBucket(key=key, count=9, window_start=old))
        await db.commit()

    assert await _one_request(sessions, key) == 200
    assert await _count(sessions, key) == 1


# --- The daily cleanup job: counters hold visitors' IP addresses ---------------------------


async def test_the_cleanup_job_deletes_counters_older_than_a_day_and_keeps_newer_ones():
    """A counter is needed only during its window (10 minutes at most), so one older than a day
    goes; one still counting (even 30 minutes old) stays."""
    now = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)
    db = AsyncMock()
    session = MagicMock(
        __aenter__=AsyncMock(return_value=db), __aexit__=AsyncMock(return_value=None)
    )
    with (
        patch("app.cli.AsyncSessionLocal", return_value=session),
        patch("app.cli.utc_now", return_value=now),
    ):
        await purge_expired_enquiries()

    statements = [call.args[0] for call in db.execute.await_args_list]
    [cleanup] = [s for s in statements if s.table.name == "rate_limit_buckets"]
    sql = cleanup.compile(dialect=postgresql.dialect())
    assert str(sql).startswith(
        "DELETE FROM rate_limit_buckets WHERE rate_limit_buckets.window_start <"
    )
    cutoff = sql.params["window_start_1"]
    assert cutoff == now - timedelta(days=1)
    assert now - timedelta(minutes=30) >= cutoff  # kept
    assert now - timedelta(days=2) < cutoff  # deleted
    db.commit.assert_awaited_once()


@pytest.mark.real_rate_limit
def test_call_click_rate_limit_exceeded():
    mock_db = _counting_db(21)  # the 21st click in the window; the limit is 20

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
