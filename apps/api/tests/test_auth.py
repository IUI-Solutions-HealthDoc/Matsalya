import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.auth import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    get_password_hash,
    hash_token,
    verify_password,
)
from app.main import app
from app.models.refresh_token import RefreshToken
from app.models.user import User


def make_test_user(**kwargs) -> User:
    now = datetime.now(UTC)
    defaults = {
        "id": uuid.uuid4(),
        "email": "admin@matsalya.com",
        "hashed_password": get_password_hash("ValidPassword123!"),
        "full_name": "Test Administrator",
        "role": "admin",
        "is_active": True,
        "token_version": 1,
        "must_change_password": False,
        "last_login_at": None,
        "created_at": now,
        "updated_at": now,
    }
    defaults.update(kwargs)
    return User(**defaults)


# ------------------------------------------------------------------------------
# 1. Cryptography & Token Utilities Tests
# ------------------------------------------------------------------------------


def test_password_hashing_and_verification():
    plain = "SuperSecretPassword123!"
    hashed = get_password_hash(plain)

    assert hashed != plain
    assert verify_password(plain, hashed) is True
    assert verify_password("WrongPassword!", hashed) is False
    assert verify_password("", hashed) is False


def test_jwt_access_token_creation_and_decoding():
    user_id = str(uuid.uuid4())
    token = create_access_token(
        subject=user_id,
        claims={"email": "admin@matsalya.com", "role": "admin"},
        expires_delta=timedelta(minutes=15),
    )

    payload = decode_access_token(token)
    assert payload is not None
    assert payload["sub"] == user_id
    assert payload["email"] == "admin@matsalya.com"
    assert payload["role"] == "admin"
    assert "exp" in payload


def test_jwt_access_token_expired():
    token = create_access_token(
        subject="test-user",
        expires_delta=timedelta(seconds=-1),
    )
    assert decode_access_token(token) is None


def test_refresh_token_generation_and_hashing():
    raw_token_1 = generate_refresh_token()
    raw_token_2 = generate_refresh_token()

    assert raw_token_1 != raw_token_2
    assert len(raw_token_1) >= 48

    hash_1 = hash_token(raw_token_1)
    hash_2 = hash_token(raw_token_1)
    assert hash_1 == hash_2
    assert len(hash_1) == 64


# ------------------------------------------------------------------------------
# 2. Login Endpoint Tests
# ------------------------------------------------------------------------------


def test_login_success():
    user = make_test_user()
    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = user
    mock_db.execute.return_value = mock_result

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/auth/login",
            json={"email": user.email, "password": "ValidPassword123!"},
        )
        assert res.status_code == 200
        data = res.json()["data"]
        assert "access_token" in data
        assert data["user"]["email"] == user.email
        assert "access_token" in res.cookies
        assert "refresh_token" in res.cookies
        assert mock_db.commit.called
    finally:
        app.dependency_overrides.clear()


def test_login_invalid_password():
    user = make_test_user()
    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = user
    mock_db.execute.return_value = mock_result

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/auth/login",
            json={"email": user.email, "password": "IncorrectPassword!"},
        )
        assert res.status_code == 401
        assert "Invalid email or password" in res.json()["detail"]
    finally:
        app.dependency_overrides.clear()


def test_login_user_not_found():
    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_result

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "nonexistent@matsalya.com", "password": "ValidPassword123!"},
        )
        assert res.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_login_inactive_user():
    user = make_test_user(is_active=False)
    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = user
    mock_db.execute.return_value = mock_result

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/auth/login",
            json={"email": user.email, "password": "ValidPassword123!"},
        )
        assert res.status_code == 401
        assert "deactivated" in res.json()["detail"]
    finally:
        app.dependency_overrides.clear()


# ------------------------------------------------------------------------------
# 3. Refresh Session Endpoint Tests
# ------------------------------------------------------------------------------


def test_refresh_session_success():
    user = make_test_user()
    now = datetime.now(UTC)
    raw_token = generate_refresh_token()
    token_record = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=now + timedelta(hours=8),
        revoked_at=None,
        session_started_at=now,
        last_used_at=now,
    )

    mock_db = AsyncMock()
    # First query finds token_record; second query finds user
    mock_res_token = MagicMock()
    mock_res_token.scalar_one_or_none.return_value = token_record

    mock_res_user = MagicMock()
    mock_res_user.scalar_one_or_none.return_value = user

    mock_db.execute.side_effect = [mock_res_token, mock_res_user]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        client.cookies.set("refresh_token", raw_token)
        res = client.post("/api/v1/auth/refresh")

        assert res.status_code == 200
        data = res.json()["data"]
        assert "access_token" in data
        assert token_record.revoked_at is not None  # Old token rotated
        assert mock_db.commit.called
    finally:
        app.dependency_overrides.clear()


def test_refresh_session_reuse_detection():
    user = make_test_user()
    now = datetime.now(UTC)
    raw_token = generate_refresh_token()
    token_record = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=now + timedelta(hours=8),
        revoked_at=now - timedelta(minutes=5),  # already revoked!
        session_started_at=now - timedelta(hours=1),
        last_used_at=now - timedelta(minutes=5),
    )

    mock_db = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = token_record
    mock_db.execute.return_value = mock_res

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        client.cookies.set("refresh_token", raw_token)
        res = client.post("/api/v1/auth/refresh")

        assert res.status_code == 401
        assert "suspicious reuse" in res.json()["detail"]
        assert mock_db.commit.called
    finally:
        app.dependency_overrides.clear()


def test_refresh_session_idle_timeout():
    user = make_test_user()
    now = datetime.now(UTC)
    raw_token = generate_refresh_token()
    token_record = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=now + timedelta(hours=8),
        revoked_at=None,
        session_started_at=now - timedelta(hours=1),
        last_used_at=now - timedelta(minutes=35),  # > 30 min idle!
    )

    mock_db = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = token_record
    mock_db.execute.return_value = mock_res

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        client.cookies.set("refresh_token", raw_token)
        res = client.post("/api/v1/auth/refresh")

        assert res.status_code == 401
        assert "inactivity" in res.json()["detail"]
        assert token_record.revoked_at is not None
    finally:
        app.dependency_overrides.clear()


def test_refresh_session_max_duration():
    user = make_test_user()
    now = datetime.now(UTC)
    raw_token = generate_refresh_token()
    token_record = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=now + timedelta(hours=8),
        revoked_at=None,
        session_started_at=now - timedelta(hours=9),  # > 8 hours!
        last_used_at=now - timedelta(minutes=2),
    )

    mock_db = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = token_record
    mock_db.execute.return_value = mock_res

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        client.cookies.set("refresh_token", raw_token)
        res = client.post("/api/v1/auth/refresh")

        assert res.status_code == 401
        assert "Maximum session duration" in res.json()["detail"]
        assert token_record.revoked_at is not None
    finally:
        app.dependency_overrides.clear()


# --- A refused session also deletes the browser's login cookies --------------------------
# Otherwise the website, still seeing cookies, kept the person away from the login page.


@pytest.fixture
def live_cookie_settings(monkeypatch):
    """The live site's cookie settings, where a mismatched deletion would be silently ignored."""
    monkeypatch.setattr(settings, "COOKIE_DOMAIN", ".matsalya.com")
    monkeypatch.setattr(settings, "COOKIE_SECURE", True)


def set_cookies(res) -> dict[str, dict]:
    """Each Set-Cookie header as {name: {"value": ..., attribute: value}} (attributes lower case)."""
    cookies = {}
    for header in res.headers.get_list("set-cookie"):
        first, *attributes = (part.strip() for part in header.split(";"))
        name, value = first.split("=", 1)
        parsed = (a.split("=", 1) if "=" in a else (a, True) for a in attributes)
        cookies[name] = {"value": value, **{key.lower(): val for key, val in parsed}}
    return cookies


# The settings a deletion must repeat exactly, or the browser keeps the cookie
MATCHING = ("domain", "path", "secure", "httponly", "samesite")


def call_with_db(path: str, rows: list, cookie: str | None = None, json=None):
    """POSTs to an auth route; the fake database answers its lookups with `rows`, in order."""
    db = AsyncMock()
    db.execute.side_effect = [MagicMock(scalar_one_or_none=MagicMock(return_value=r)) for r in rows]
    app.dependency_overrides[get_db] = lambda: db
    try:
        client = TestClient(app)
        if cookie:
            client.cookies.set("refresh_token", cookie)
        return client.post(f"/api/v1/auth{path}", json=json), db
    finally:
        app.dependency_overrides.clear()


def stored_token(**changes) -> tuple[str, RefreshToken]:
    """A refresh token as saved in the database (fine unless `changes` say otherwise)."""
    now = datetime.now(UTC)
    raw = generate_refresh_token()
    fields = {
        "id": uuid.uuid4(),
        "user_id": uuid.uuid4(),
        "token_hash": hash_token(raw),
        "expires_at": now + timedelta(hours=8),
        "revoked_at": None,
        "session_started_at": now - timedelta(hours=1),
        "last_used_at": now - timedelta(minutes=2),
    }
    return raw, RefreshToken(**{**fields, **changes})


def minutes_ago(minutes: int) -> datetime:
    return datetime.now(UTC) - timedelta(minutes=minutes)


REFUSALS = {
    "no cookie": ({}, None, "Refresh token missing"),
    "unknown token": ({}, None, "Invalid refresh token"),
    "reused token": ({"revoked_at": minutes_ago(5)}, None, "suspicious reuse"),
    "expired token": ({"expires_at": minutes_ago(1)}, None, "has expired"),
    "idle 35 minutes": ({"last_used_at": minutes_ago(35)}, None, "inactivity"),
    "after 9 hours": ({"session_started_at": minutes_ago(9 * 60)}, None, "Maximum session"),
    "deactivated person": ({}, make_test_user(is_active=False), "inactive"),
}


@pytest.mark.parametrize("case", list(REFUSALS))
def test_every_refused_session_deletes_both_cookies_like_login_set_them(live_cookie_settings, case):
    changes, user, message = REFUSALS[case]
    login, _ = call_with_db(
        "/login",
        [make_test_user()],
        json={"email": "admin@matsalya.com", "password": "ValidPassword123!"},
    )
    raw, token = stored_token(**changes)
    rows = [] if case == "no cookie" else [None] if case == "unknown token" else [token, user]

    res, _ = call_with_db("/refresh", rows, cookie=None if case == "no cookie" else raw)

    assert res.status_code == 401 and message in res.json()["detail"]
    created, deleted = set_cookies(login), set_cookies(res)
    for name in ("access_token", "refresh_token"):
        assert deleted[name]["max-age"] == "0"
        assert {k: deleted[name].get(k) for k in MATCHING} == {
            k: created[name].get(k) for k in MATCHING
        }
    assert (
        created["refresh_token"]["domain"] == ".matsalya.com" and created["refresh_token"]["secure"]
    )


@pytest.mark.parametrize(
    "case", ["expired token", "idle 35 minutes", "after 9 hours", "deactivated person"]
)
def test_a_refused_token_is_also_cancelled_in_the_database(case):
    changes, user, _ = REFUSALS[case]
    raw, token = stored_token(**changes)
    res, db = call_with_db("/refresh", [token, user], cookie=raw)
    assert res.status_code == 401
    assert token.revoked_at is not None
    db.commit.assert_awaited_once()


def test_a_reused_token_cancels_every_session_of_that_person():
    raw, token = stored_token(revoked_at=minutes_ago(5))
    res, db = call_with_db("/refresh", [token, None], cookie=raw)
    assert res.status_code == 401
    cancel_all = db.execute.await_args_list[1].args[0]
    assert cancel_all.is_update and str(cancel_all.table) == "refresh_tokens"
    db.commit.assert_awaited_once()


def test_a_good_refresh_sets_fresh_cookies_and_deletes_nothing():
    """The fix must not log out people whose session is fine."""
    user = make_test_user()
    raw, token = stored_token(user_id=user.id)
    res, _ = call_with_db("/refresh", [token, user], cookie=raw)
    assert res.status_code == 200
    cookies = set_cookies(res)
    assert set(cookies) == {"access_token", "refresh_token"}
    assert all(c["value"] and c["max-age"] != "0" for c in cookies.values())


def test_a_session_ended_by_an_admin_is_refused_and_its_cookies_deleted():
    """As after a password reset (end_all_sessions): the person's tokens are all cancelled."""
    raw, token = stored_token(revoked_at=minutes_ago(1))  # cancelled, never replaced
    res, _ = call_with_db("/refresh", [token, None], cookie=raw)
    assert res.status_code == 401
    assert all(c["max-age"] == "0" for c in set_cookies(res).values())
    assert set(set_cookies(res)) == {"access_token", "refresh_token"}


# ------------------------------------------------------------------------------
# 4. Logout & /me Endpoint Tests
# ------------------------------------------------------------------------------


def test_logout():
    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_result

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        client.cookies.set("access_token", "sample-access-token")
        client.cookies.set("refresh_token", "sample-refresh-token")

        res = client.post("/api/v1/auth/logout")
        assert res.status_code == 200
        assert res.json()["data"]["message"] == "Successfully logged out"
    finally:
        app.dependency_overrides.clear()


def test_logout_with_revoking_existing_token():
    user = make_test_user()
    now = datetime.now(UTC)
    raw_token = generate_refresh_token()
    token_record = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=now + timedelta(hours=8),
        revoked_at=None,
        session_started_at=now,
        last_used_at=now,
    )

    mock_db = AsyncMock()
    mock_result = MagicMock()
    mock_result.scalar_one_or_none.return_value = token_record
    mock_db.execute.return_value = mock_result

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        client.cookies.set("refresh_token", raw_token)

        res = client.post("/api/v1/auth/logout")
        assert res.status_code == 200
        assert token_record.revoked_at is not None
        assert mock_db.commit.called
    finally:
        app.dependency_overrides.clear()


def test_get_me_authenticated():
    user = make_test_user()
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        client = TestClient(app)
        res = client.get("/api/v1/auth/me")
        assert res.status_code == 200
        assert res.json()["data"]["email"] == user.email
    finally:
        app.dependency_overrides.clear()


def test_get_me_unauthenticated():
    client = TestClient(app)
    res = client.get("/api/v1/auth/me")
    assert res.status_code == 401


# ------------------------------------------------------------------------------
# 5. Password Change Endpoint Tests
# ------------------------------------------------------------------------------


def test_change_password_success():
    user = make_test_user()
    mock_db = AsyncMock()
    app.dependency_overrides[get_db] = lambda: mock_db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/auth/change-password",
            json={
                "current_password": "ValidPassword123!",
                "new_password": "NewSecretPassword456!",
            },
        )
        assert res.status_code == 200
        assert "Password changed successfully" in res.json()["data"]["message"]
        assert verify_password("NewSecretPassword456!", user.hashed_password) is True
        assert mock_db.commit.called
    finally:
        app.dependency_overrides.clear()


def test_change_password_wrong_current():
    user = make_test_user()
    mock_db = AsyncMock()
    app.dependency_overrides[get_db] = lambda: mock_db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/auth/change-password",
            json={
                "current_password": "WrongPassword123!",
                "new_password": "NewSecretPassword456!",
            },
        )
        assert res.status_code == 400
        assert "Current password is incorrect" in res.json()["detail"]
    finally:
        app.dependency_overrides.clear()


def test_change_password_identical_to_old():
    user = make_test_user()
    mock_db = AsyncMock()
    app.dependency_overrides[get_db] = lambda: mock_db
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/auth/change-password",
            json={
                "current_password": "ValidPassword123!",
                "new_password": "ValidPassword123!",
            },
        )
        assert res.status_code == 400
        assert "cannot be identical" in res.json()["detail"]
    finally:
        app.dependency_overrides.clear()


# ------------------------------------------------------------------------------
# 6. CLI Admin Commands Tests
# ------------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_cli_create_admin_success(monkeypatch):
    from unittest.mock import patch

    from app.cli import create_admin

    mock_session = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = None  # user doesn't exist yet
    mock_session.execute.return_value = mock_res

    mock_session_ctx = MagicMock()
    mock_session_ctx.__aenter__.return_value = mock_session
    mock_session_ctx.__aexit__.return_value = None

    with patch("app.cli.AsyncSessionLocal", return_value=mock_session_ctx):
        await create_admin(
            email="newadmin@matsalya.com",
            password="NewAdminPassword123!",
            name="New Admin",
        )
        assert mock_session.add.called
        assert mock_session.commit.called


@pytest.mark.asyncio
async def test_cli_create_admin_already_exists(monkeypatch):
    from unittest.mock import patch

    from app.cli import create_admin

    existing_user = make_test_user(email="existing@matsalya.com")
    mock_session = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = existing_user
    mock_session.execute.return_value = mock_res

    mock_session_ctx = MagicMock()
    mock_session_ctx.__aenter__.return_value = mock_session
    mock_session_ctx.__aexit__.return_value = None

    with patch("app.cli.AsyncSessionLocal", return_value=mock_session_ctx):
        await create_admin(
            email="existing@matsalya.com",
            password="NewAdminPassword123!",
        )
        assert not mock_session.add.called


@pytest.mark.asyncio
async def test_cli_reset_password_success(monkeypatch):
    from unittest.mock import patch

    from app.cli import reset_password

    existing_user = make_test_user(email="admin@matsalya.com")
    mock_session = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = existing_user
    mock_session.execute.return_value = mock_res

    mock_session_ctx = MagicMock()
    mock_session_ctx.__aenter__.return_value = mock_session
    mock_session_ctx.__aexit__.return_value = None

    with patch("app.cli.AsyncSessionLocal", return_value=mock_session_ctx):
        await reset_password(
            email="admin@matsalya.com",
            new_password="NewResetPassword999!",
        )
        assert verify_password("NewResetPassword999!", existing_user.hashed_password) is True
        assert mock_session.commit.called
        assert existing_user.token_version == 2


@pytest.mark.real_rate_limit
def test_login_rate_limiting_triggers_429():
    """Verify that the 6th rapid login attempt triggers rate limiting (HTTP 429)."""
    mock_db = AsyncMock()
    counted = MagicMock()
    counted.scalar_one.return_value = 6  # this IP's 6th attempt in the window
    mock_db.execute.return_value = counted

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        response = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@matsalya.com", "password": "AnyPassword123!"},
        )
        assert response.status_code == 429
        assert "Too many requests" in response.json()["detail"]
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_login_password_max_length_validation():
    """Verify that passwords exceeding 128 characters fail validation with HTTP 422."""
    client = TestClient(app)
    too_long_password = "A" * 129
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@matsalya.com", "password": too_long_password},
    )
    assert response.status_code == 422


def test_token_version_invalidation_after_password_change():
    """Verify that an access token issued with an older token_version is rejected with 401."""
    user = make_test_user(token_version=2)
    old_token = create_access_token(
        subject=str(user.id),
        claims={"email": user.email, "role": user.role, "tv": 1},  # old token version
    )

    mock_db = AsyncMock()
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = user
    mock_db.execute.return_value = mock_scalar

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        response = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {old_token}"},
        )
        assert response.status_code == 401
        assert "revoked" in response.json()["detail"].lower()
    finally:
        app.dependency_overrides.pop(get_db, None)
