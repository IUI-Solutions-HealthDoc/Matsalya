"""Roles and permissions: who may use which admin route.

Every admin route asks for one permission key (require_permission); a role is the set of
keys in app/core/permissions.py. These tests check the mapping, every route for every role,
that a role change applies straight away, and that no admin route was left without a check.
"""

import re
import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.core import permissions
from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.security import create_access_token, decode_access_token, get_password_hash
from app.main import app
from app.models.user import User
from tests.helpers import log_in, record_refreshes

ROLES = ("admin", "editor", "enquiry_handler")
PASSWORD = "Staff-Test-Pass-91!"

# Routes anyone may call (the website, the forms, logging in) or any logged-in staff member
OPEN_ROUTES = {
    ("GET", "/"),
    ("GET", "/api/v1/health"),
    ("POST", "/api/v1/auth/login"),
    ("POST", "/api/v1/auth/refresh"),
    ("POST", "/api/v1/auth/logout"),
    ("GET", "/api/v1/auth/me"),  # your own details
    ("PATCH", "/api/v1/auth/me"),  # your own name
    ("POST", "/api/v1/auth/logout-everywhere"),  # your own logins
    ("POST", "/api/v1/auth/change-password"),  # your own password
    ("GET", "/api/v1/dashboard/summary"),  # all staff; each part is filtered by role
    ("POST", "/api/v1/enquiries"),
    ("POST", "/api/v1/events/call-click"),
    ("GET", "/api/v1/settings"),
    ("GET", "/api/v1/consent-version"),
    ("GET", "/api/v1/blog"),
    ("GET", "/api/v1/blog/{slug}"),
    ("GET", "/api/v1/treatments"),
    ("GET", "/api/v1/treatments/{slug}"),
    ("GET", "/api/v1/stories"),
    ("GET", "/api/v1/stories/{slug}"),
    ("GET", "/api/v1/pages/{slug}"),
    ("GET", "/api/v1/faqs"),
    ("GET", "/api/v1/stats"),
    ("GET", "/api/v1/reviews"),
    ("POST", "/api/v1/reviews"),
}


def _keys(dependant) -> set[str]:
    """Every permission key a route asks for, including its router's."""
    found = {dependant.call.permission} if hasattr(dependant.call, "permission") else set()
    for sub in dependant.dependencies:
        found |= _keys(sub)
    return found


def _api_routes():
    """(method, full path, keys) for every API route. FastAPI 0.16x keeps included routers
    nested, so their routes come from the flattened list each one builds."""
    for route in app.routes:
        flat = (
            route.effective_route_contexts() if hasattr(route, "effective_route_contexts") else []
        )
        if isinstance(route, APIRoute):
            flat = [route]
        for r in flat:
            for method in r.methods:
                yield method, r.path, _keys(r.dependant)


GUARDED = sorted((m, p, k.pop()) for m, p, k in _api_routes() if len(k) == 1)


def _url(path: str) -> str:
    # Any id will do: the permission check runs before the route looks anything up
    return re.sub(r"\{[^}]+\}", lambda _: str(uuid.uuid4()), path)


def _user(role: str) -> User:
    now = datetime.now(UTC)
    return User(
        id=uuid.uuid4(),
        email=f"{role}@example.com",
        hashed_password=get_password_hash(PASSWORD),
        full_name="Staff Member",
        role=role,
        is_active=True,
        token_version=1,
        must_change_password=False,
        created_at=now,
        updated_at=now,
    )


@pytest.fixture(autouse=True)
def clean_overrides(monkeypatch):
    record_refreshes(monkeypatch)  # allowed calls never reach the real website
    app.dependency_overrides[get_db] = lambda: AsyncMock()
    yield
    app.dependency_overrides.clear()


# --- 1. The role list -----------------------------------------------------------------


def test_roles_hold_the_agreed_keys():
    assert permissions.permissions_for("admin") == permissions.ALL
    assert permissions.permissions_for("editor") == {
        permissions.CONTENT,
        permissions.REVIEWS,
        permissions.MEDIA,
    }
    assert permissions.permissions_for("enquiry_handler") == {permissions.ENQUIRIES}


@pytest.mark.parametrize("role", ["superadmin", "", None, "Admin"])
def test_an_unknown_role_holds_no_keys(role):
    assert permissions.permissions_for(role) == frozenset()


# --- 2-4. Every guarded route, for every role, and for nobody -------------------------


@pytest.mark.parametrize("role", ROLES)
@pytest.mark.parametrize(("method", "path", "key"), GUARDED)
def test_each_role_reaches_only_its_routes(role, method, path, key):
    log_in(role)
    res = TestClient(app, raise_server_exceptions=False).request(method, _url(path), json={})
    if key in permissions.permissions_for(role):
        assert res.status_code not in (401, 403), f"{role} should reach {method} {path}"
    else:
        assert res.status_code == 403, f"{role} should be refused {method} {path}"


@pytest.mark.parametrize(("method", "path", "key"), GUARDED)
def test_guarded_routes_need_a_login(method, path, key):
    res = TestClient(app).request(method, _url(path), json={})
    assert res.status_code == 401


def test_the_agreed_areas_have_the_agreed_keys():
    by_route = {(m, p): k for m, p, k in GUARDED}
    assert by_route[("GET", "/api/v1/treatments/admin")] == permissions.CONTENT
    assert by_route[("POST", "/api/v1/faqs/{faq_id}/publish")] == permissions.CONTENT
    assert by_route[("DELETE", "/api/v1/media/{media_id}")] == permissions.MEDIA
    assert by_route[("GET", "/api/v1/reviews/all")] == permissions.REVIEWS
    assert by_route[("PATCH", "/api/v1/enquiries/{enquiry_id}")] == permissions.ENQUIRIES
    assert (
        by_route[("POST", "/api/v1/enquiries/{enquiry_id}/anonymize")]
        == permissions.ENQUIRIES_ERASE
    )
    assert by_route[("PATCH", "/api/v1/settings")] == permissions.SETTINGS


def test_public_routes_stay_open():
    client = TestClient(app, raise_server_exceptions=False)
    for path in ("/api/v1/treatments", "/api/v1/faqs", "/api/v1/settings"):
        assert client.get(path).status_code not in (401, 403), path


# --- 5. /auth/me tells the admin panel what to show -----------------------------------


@pytest.mark.parametrize("role", ROLES)
def test_me_lists_the_role_keys(role):
    user = _user(role)
    app.dependency_overrides[get_current_user] = lambda: user
    data = TestClient(app).get("/api/v1/auth/me").json()["data"]
    assert data["role"] == role
    assert data["permissions"] == sorted(permissions.permissions_for(role))


# --- 6. Dashboard: each role sees only its parts --------------------------------------


def _dashboard(role: str, scalars: list[int], executes: list) -> dict:
    db = AsyncMock()
    db.scalar = AsyncMock(side_effect=scalars)
    db.execute = AsyncMock(side_effect=executes)
    app.dependency_overrides[get_db] = lambda: db
    log_in(role)
    res = TestClient(app).get("/api/v1/dashboard/summary")
    assert res.status_code == 200
    return res.json()["data"]


def test_dashboard_for_an_editor_has_no_enquiries_or_call_clicks():
    # blog (2,0), treatment (1,0), story (0,0), page (0,0), stat (0,0), images missing alt (3)
    data = _dashboard("editor", [2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 3], [])
    kpis = data["kpis"]
    assert kpis["new_enquiries_count"] is None
    assert kpis["unnotified_enquiries_count"] is None
    assert kpis["call_clicks_14d_count"] is None
    assert kpis["drafts_and_pending_count"] == 3
    assert data["recent_enquiries"] is None
    assert data["call_clicks_chart"] is None
    assert {i["category"] for i in data["needs_attention"]} == {"draft_pending", "missing_alt"}


def test_dashboard_for_an_enquiry_handler_has_no_content_to_dos():
    no_rows = MagicMock()
    no_rows.scalars.return_value.all.return_value = []
    # new enquiries, not notified, call clicks, failed notification emails
    data = _dashboard("enquiry_handler", [3, 1, 12, 1], [no_rows, no_rows])
    assert data["kpis"]["new_enquiries_count"] == 3
    assert data["kpis"]["drafts_and_pending_count"] is None
    assert data["recent_enquiries"] == []
    assert len(data["call_clicks_chart"]) == 14
    assert [i["category"] for i in data["needs_attention"]] == ["email_failed"]


def test_dashboard_for_an_admin_has_everything():
    no_rows = MagicMock()
    no_rows.scalars.return_value.all.return_value = []
    data = _dashboard("admin", [3, 1, 12, 2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 3], [no_rows, no_rows])
    assert None not in data["kpis"].values()
    assert data["recent_enquiries"] == [] and len(data["call_clicks_chart"]) == 14
    assert {i["category"] for i in data["needs_attention"]} == {
        "email_failed",
        "draft_pending",
        "missing_alt",
    }


# --- 7. Safety net: no admin route without a check ------------------------------------


def test_every_route_is_open_on_purpose_or_asks_for_one_key():
    unchecked = sorted((m, p) for m, p, k in _api_routes() if not k and (m, p) not in OPEN_ROUTES)
    assert not unchecked, f"Add require_permission(...) to these, or list them as open: {unchecked}"
    several = sorted((m, p) for m, p, k in _api_routes() if len(k) > 1)
    assert not several, f"These ask for more than one key: {several}"


# --- 8. A role change applies on the next request, whatever the token says -----------


def _with_token_but_db_role(token_role: str, db_role: str) -> int:
    user = _user(db_role)
    # A real token (no faked login), still carrying the role it was issued with
    token = create_access_token(subject=str(user.id), claims={"role": token_role, "tv": 1})
    found = MagicMock()
    found.scalar_one_or_none.return_value = user
    db = AsyncMock()
    db.execute.return_value = found
    app.dependency_overrides[get_db] = lambda: db
    res = TestClient(app, raise_server_exceptions=False).get(
        "/api/v1/treatments/admin", headers={"Authorization": f"Bearer {token}"}
    )
    return res.status_code


def test_demoted_admin_is_refused_at_once():
    assert _with_token_but_db_role("admin", "enquiry_handler") == 403


def test_promoted_enquiry_handler_is_let_in_at_once():
    assert _with_token_but_db_role("enquiry_handler", "editor") not in (401, 403)


def test_login_gives_the_keys_but_the_token_does_not_carry_the_role():
    user = _user("editor")
    found = MagicMock()
    found.scalar_one_or_none.return_value = user
    db = AsyncMock()
    db.execute.return_value = found
    app.dependency_overrides[get_db] = lambda: db

    res = TestClient(app).post(
        "/api/v1/auth/login", json={"email": user.email, "password": PASSWORD}
    )

    assert res.status_code == 200, res.text
    assert res.json()["data"]["user"]["permissions"] == sorted(
        permissions.permissions_for("editor")
    )
    assert "role" not in decode_access_token(res.cookies["access_token"])
