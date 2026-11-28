"""My account: every staff member can change their own name and log themselves out everywhere.
Requests carry a real login token, so the real checks run (see test_users_admin)."""

import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app
from tests.test_users_admin import _call, _ended_sessions, _user

ME = "/api/v1/auth/me"
EVERYWHERE = "/api/v1/auth/logout-everywhere"


@pytest.fixture(autouse=True)
def clean_overrides():
    yield
    app.dependency_overrides.clear()


@pytest.mark.parametrize("role", ["admin", "editor", "enquiry_handler"])
def test_every_role_can_change_their_own_name(role):
    me = _user(role)
    res = _call(me, "PATCH", ME, json={"full_name": "  Dr Asha Rao "})
    assert res.status_code == 200, res.text
    assert res.json()["data"]["full_name"] == "Dr Asha Rao"
    assert me.full_name == "Dr Asha Rao"


@pytest.mark.parametrize("extra", [{"email": "new@example.com"}, {"role": "admin"}])
def test_email_and_role_cant_be_changed_here(extra):
    me = _user("editor")
    res = _call(me, "PATCH", ME, json={"full_name": "Asha", **extra})
    assert res.status_code == 422
    assert (me.role, me.full_name) == ("editor", "Staff Member")


@pytest.mark.parametrize("name", ["", "   ", "a" * 256])
def test_a_blank_or_too_long_name_is_refused(name):
    me = _user()
    assert _call(me, "PATCH", ME, json={"full_name": name}).status_code == 422
    assert me.full_name == "Staff Member"


def test_log_out_everywhere_ends_every_login_including_this_one():
    me = _user()
    res = _call(me, "POST", EVERYWHERE)
    assert res.status_code == 200
    assert _ended_sessions(app.dependency_overrides[get_db](), me)
    cleared = res.headers.get_list("set-cookie")
    assert any(c.startswith('access_token=""') for c in cleared)
    assert any(c.startswith('refresh_token=""') for c in cleared)
    assert _call(me, tv=1).status_code == 401  # the token this browser held


@pytest.mark.parametrize(("method", "path"), [("PATCH", ME), ("POST", EVERYWHERE)])
def test_not_while_a_temporary_password_is_waiting_to_be_changed(method, path):
    me = _user(must_change_password=True)
    res = _call(me, method, path, json={"full_name": "Asha"})
    assert res.status_code == 403
    assert me.token_version == 1 and me.full_name == "Staff Member"


@pytest.mark.parametrize(("method", "path"), [("PATCH", ME), ("POST", EVERYWHERE)])
def test_not_logged_in_is_refused(method, path):
    res = TestClient(app).request(method, path, json={"full_name": "Asha"})
    assert res.status_code == 401
