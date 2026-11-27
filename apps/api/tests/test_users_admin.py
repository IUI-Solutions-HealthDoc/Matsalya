"""Users page (Admin only): add, edit, deactivate, reset password, log out everywhere, and the
temporary password that must be changed before anything else works.

Each test uses a fake database. "Their next request" is sent with a real login token, so the
real checks run: the user is read from the database and must be active with a matching
token_version.
"""

import logging
import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.security import create_access_token, get_password_hash, verify_password
from app.main import app
from app.models.refresh_token import RefreshToken
from app.models.user import User
from tests.helpers import has_condition, log_in

PASSWORD = "Staff-Test-Pass-91!"
USERS = "/api/v1/users"


def _user(role: str = "editor", **fields) -> User:
    now = datetime.now(UTC)
    values = {
        "id": uuid.uuid4(),
        "email": f"{role}-{uuid.uuid4().hex[:6]}@example.com",
        "hashed_password": get_password_hash(PASSWORD),
        "full_name": "Staff Member",
        "role": role,
        "is_active": True,
        "token_version": 1,
        "must_change_password": False,
        "created_at": now,
        "updated_at": now,
    }
    return User(**(values | fields))


def _office(*users: User, email_taken: bool = False, other_admins: int = 1) -> AsyncMock:
    """A fake database holding `users`, with the Admin `me` logged in."""
    by_id = {u.id: u for u in users}
    db = AsyncMock()
    db.add = MagicMock()
    db.get.side_effect = lambda _model, user_id: by_id.get(user_id)

    async def scalar(stmt):
        # Either "how many other active Admins" or "who already has this email"
        if "count" in str(stmt):
            return other_admins
        return uuid.uuid4() if email_taken else None

    async def refresh(user):  # what saving fills in
        user.id = user.id or uuid.uuid4()
        user.created_at = user.created_at or datetime.now(UTC)

    db.scalar.side_effect = scalar
    db.refresh.side_effect = refresh
    app.dependency_overrides[get_db] = lambda: db
    return db


def _as_admin(me: User | None = None) -> User:
    me = me or _user("admin")
    app.dependency_overrides[get_current_user] = lambda: me
    return me


def _call(user: User, method: str = "GET", path: str = "/api/v1/auth/me", tv: int = 1, **kw):
    """A request from `user` with a real token issued at token_version `tv`; the database
    holds `user` as it is now."""
    token = create_access_token(subject=str(user.id), claims={"tv": tv})
    found = MagicMock()
    found.scalar_one_or_none.return_value = user
    db = AsyncMock()
    db.execute.return_value = found
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides.pop(get_current_user, None)
    client = TestClient(app, raise_server_exceptions=False)
    return client.request(method, path, headers={"Authorization": f"Bearer {token}"}, **kw)


def _login(user: User, email: str, password: str):
    found = MagicMock()
    found.scalar_one_or_none.return_value = user
    db = AsyncMock()
    db.execute.return_value = found
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides.pop(get_current_user, None)
    res = TestClient(app).post("/api/v1/auth/login", json={"email": email, "password": password})
    return res, db


def _ended_sessions(db: AsyncMock, user: User) -> bool:
    """token_version went up and the refresh tokens were revoked."""
    revoke = f"UPDATE {RefreshToken.__tablename__}"
    revoked = any(str(c.args[0]).startswith(revoke) for c in db.execute.call_args_list)
    return revoked and user.token_version == 2


@pytest.fixture(autouse=True)
def clean_overrides():
    yield
    app.dependency_overrides.clear()


# --- 1. Admin only ---------------------------------------------------------------------


@pytest.mark.parametrize(("role", "code"), [("editor", 403), ("enquiry_handler", 403), (None, 401)])
def test_only_admins_reach_the_users_page(role, code):
    _office()
    log_in(role)
    assert TestClient(app).get(USERS).status_code == code


# --- 2. Adding a user ------------------------------------------------------------------


def test_add_user_gives_a_temporary_password_once_and_saves_only_its_hash():
    db = _office()
    _as_admin()
    res = TestClient(app).post(
        USERS, json={"email": "New.Person@Example.com", "full_name": " Asha Rao ", "role": "editor"}
    )

    assert res.status_code == 201, res.text
    data = res.json()["data"]
    temporary = data["temporary_password"]
    assert len(temporary) >= 12
    assert data["user"]["email"] == "new.person@example.com"
    assert data["user"]["full_name"] == "Asha Rao"
    assert data["user"]["must_change_password"] is True
    saved = db.add.call_args.args[0]
    assert saved.hashed_password != temporary
    assert verify_password(temporary, saved.hashed_password)


def test_new_user_logs_in_whatever_the_email_case():
    user = _user(email="new.person@example.com", must_change_password=True)
    res, db = _login(user, "New.Person@EXAMPLE.com", PASSWORD)

    assert res.status_code == 200
    assert res.json()["data"]["user"]["must_change_password"] is True
    looked_up = func.lower(User.email) == "new.person@example.com"
    assert any(
        hasattr(c.args[0], "whereclause") and has_condition(c.args[0], looked_up)
        for c in db.execute.call_args_list
    )


def test_add_user_refuses_an_email_already_used_in_any_case():
    db = _office(email_taken=True)
    _as_admin()
    res = TestClient(app).post(
        USERS, json={"email": "Taken@Example.com", "full_name": "A", "role": "editor"}
    )
    assert res.status_code == 409
    assert has_condition(db.scalar.call_args.args[0], func.lower(User.email) == "taken@example.com")
    db.commit.assert_not_awaited()


@pytest.mark.parametrize(
    "body",
    [
        {"email": "a@example.com", "full_name": "A", "role": "superadmin"},
        {"email": "a@example.com", "full_name": "A", "role": "Admin"},
        {"email": "not-an-email", "full_name": "A", "role": "editor"},
        {"email": "a@example.com", "full_name": "   ", "role": "editor"},
    ],
)
def test_add_user_refuses_a_wrong_role_email_or_name(body):
    _office()
    _as_admin()
    assert TestClient(app).post(USERS, json=body).status_code == 422


# --- 3. Editing ------------------------------------------------------------------------


def test_edit_saves_name_and_email():
    user = _user()
    db = _office(user)
    _as_admin()
    res = TestClient(app).patch(
        f"{USERS}/{user.id}", json={"full_name": "Asha R", "email": "Asha@Example.com"}
    )
    assert res.status_code == 200, res.text
    assert (user.full_name, user.email) == ("Asha R", "asha@example.com")
    assert user.token_version == 1  # a name or email change doesn't log them out
    db.commit.assert_awaited()


def test_edit_refuses_an_email_another_user_has():
    user = _user()
    _office(user, email_taken=True)
    _as_admin()
    res = TestClient(app).patch(f"{USERS}/{user.id}", json={"email": "taken@example.com"})
    assert res.status_code == 409


def test_role_change_refuses_their_very_next_request():
    user = _user("editor")
    assert _call(user).status_code == 200
    db = _office(user)
    _as_admin()

    res = TestClient(app).patch(f"{USERS}/{user.id}", json={"role": "enquiry_handler"})

    assert res.status_code == 200
    assert _ended_sessions(db, user)
    assert _call(user, tv=1).status_code == 401  # the token they still hold
    assert _call(user, tv=2).status_code == 200  # after logging in again


# --- 4. Safety rules -------------------------------------------------------------------


@pytest.mark.parametrize("body", [{"role": "editor"}, {"is_active": False}])
def test_you_cant_change_your_own_role_or_deactivate_yourself(body):
    me = _user("admin")
    _office(me, other_admins=3)
    _as_admin(me)
    res = TestClient(app).patch(f"{USERS}/{me.id}", json=body)
    assert res.status_code == 400
    assert (me.role, me.is_active) == ("admin", True)


def test_you_can_change_your_own_name():
    me = _user("admin")
    _office(me)
    _as_admin(me)
    assert (
        TestClient(app).patch(f"{USERS}/{me.id}", json={"full_name": "Dr Rao"}).status_code == 200
    )
    assert me.full_name == "Dr Rao"


@pytest.mark.parametrize("body", [{"role": "editor"}, {"is_active": False}])
def test_the_last_active_admin_cant_be_demoted_or_deactivated(body):
    other_admin = _user("admin")
    db = _office(other_admin, other_admins=0)
    _as_admin()  # e.g. this Admin was just deactivated by someone else
    res = TestClient(app).patch(f"{USERS}/{other_admin.id}", json=body)

    assert res.status_code == 409
    assert (other_admin.role, other_admin.is_active) == ("admin", True)
    assert "pg_advisory_xact_lock" in str(db.execute.call_args_list[0].args[0])
    db.commit.assert_not_awaited()


@pytest.mark.parametrize("body", [{"role": "editor"}, {"is_active": False}])
def test_an_admin_can_be_demoted_or_deactivated_while_another_remains(body):
    other_admin = _user("admin")
    _office(other_admin, other_admins=1)
    _as_admin()
    assert TestClient(app).patch(f"{USERS}/{other_admin.id}", json=body).status_code == 200


# --- 5. Deactivate, reactivate, reset password, log out everywhere ---------------------


def test_deactivated_user_is_refused_at_once_and_cant_log_in():
    user = _user()
    db = _office(user)
    _as_admin()
    res = TestClient(app).patch(f"{USERS}/{user.id}", json={"is_active": False})

    assert res.status_code == 200
    assert _ended_sessions(db, user)
    assert _call(user, tv=2).status_code == 401  # even with a brand-new token
    assert _login(user, user.email, PASSWORD)[0].status_code == 401


def test_reactivated_user_can_log_in_again():
    user = _user(is_active=False)
    _office(user)
    _as_admin()
    assert TestClient(app).patch(f"{USERS}/{user.id}", json={"is_active": True}).status_code == 200
    assert _login(user, user.email, PASSWORD)[0].status_code == 200


def test_reset_gives_a_new_password_and_ends_their_sessions():
    user = _user()
    db = _office(user)
    _as_admin()
    res = TestClient(app).post(f"{USERS}/{user.id}/reset-password")

    assert res.status_code == 200
    temporary = res.json()["data"]["temporary_password"]
    assert _ended_sessions(db, user)
    assert user.must_change_password is True
    assert _call(user, tv=1).status_code == 401  # whoever was logged in as them is out
    assert _login(user, user.email, PASSWORD)[0].status_code == 401
    assert _login(user, user.email, temporary)[0].status_code == 200


def test_you_reset_your_own_password_with_change_password_instead():
    me = _user("admin")
    _office(me)
    _as_admin(me)
    assert TestClient(app).post(f"{USERS}/{me.id}/reset-password").status_code == 400


def test_log_out_everywhere_ends_all_their_sessions():
    user = _user()
    db = _office(user)
    _as_admin()
    assert TestClient(app).post(f"{USERS}/{user.id}/logout-everywhere").status_code == 200
    assert _ended_sessions(db, user)
    assert _call(user, tv=1).status_code == 401


def test_unknown_user_is_not_found():
    _office()
    _as_admin()
    assert TestClient(app).post(f"{USERS}/{uuid.uuid4()}/logout-everywhere").status_code == 404


# --- 6. Never shown again ----------------------------------------------------------------


def test_the_temporary_password_and_hashes_are_never_shown_again(caplog):
    caplog.set_level(logging.DEBUG)
    db = _office()
    _as_admin()
    client = TestClient(app)
    temporary = client.post(
        USERS, json={"email": "new@example.com", "full_name": "A", "role": "editor"}
    ).json()["data"]["temporary_password"]
    saved = db.add.call_args.args[0]
    rows = MagicMock()
    rows.scalars.return_value.all.return_value = [saved]
    db.execute.return_value = rows
    db.get.side_effect = lambda _model, _id: saved

    listed = client.get(USERS)
    edited = client.patch(f"{USERS}/{saved.id}", json={"full_name": "B"})

    for res in (listed, edited):
        assert res.status_code == 200
        assert temporary not in res.text
        assert "password" not in res.text.replace("must_change_password", "")
    assert temporary not in caplog.text


def test_there_is_no_delete_route():
    _office()
    _as_admin()
    assert TestClient(app).delete(f"{USERS}/{uuid.uuid4()}").status_code == 405


# --- 7. First login: the temporary password must be changed first --------------------


def test_with_a_temporary_password_only_me_and_change_password_work():
    user = _user("editor", must_change_password=True)
    me = _call(user)
    assert me.status_code == 200 and me.json()["data"]["must_change_password"] is True
    for path in ("/api/v1/treatments/admin", "/api/v1/dashboard/summary"):
        res = _call(user, path=path)
        assert res.status_code == 403, path
        assert res.json()["detail"] == "Please change your temporary password first"


def test_changing_the_temporary_password_unlocks_everything():
    user = _user("editor", must_change_password=True)
    res = _call(
        user,
        "POST",
        "/api/v1/auth/change-password",
        json={"current_password": PASSWORD, "new_password": "My-Own-Pass-2026!"},
    )
    assert res.status_code == 200, res.text
    assert user.must_change_password is False
    assert verify_password("My-Own-Pass-2026!", user.hashed_password)
    assert _call(user, path="/api/v1/treatments/admin", tv=2).status_code not in (401, 403)


def test_the_new_password_must_differ_from_the_temporary_one():
    user = _user("editor", must_change_password=True)
    res = _call(
        user,
        "POST",
        "/api/v1/auth/change-password",
        json={"current_password": PASSWORD, "new_password": PASSWORD},
    )
    assert res.status_code == 400
    assert user.must_change_password is True
