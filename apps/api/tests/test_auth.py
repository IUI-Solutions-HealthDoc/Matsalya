import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.auth import get_current_user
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


def test_login_rate_limiting_triggers_429():
    """Verify that 6 rapid login attempts trigger rate limiting (HTTP 429)."""
    from app.models.rate_limit_bucket import RateLimitBucket

    mock_db = AsyncMock()
    now = datetime.now(UTC)
    existing_bucket = RateLimitBucket(key="login:testclient", count=5, window_start=now)

    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = existing_bucket
    mock_db.execute.return_value = mock_scalar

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
