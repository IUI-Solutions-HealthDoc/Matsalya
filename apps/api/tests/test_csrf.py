"""CSRF: a request that changes data is accepted only from our own website's exact address."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.csrf import OriginCheckMiddleware
from app.core.database import get_db
from app.main import app

OURS = "https://www.matsalya.com"
# The API's CORS layer reads its list once at start-up, so pre-flights use that address
STARTUP_ADDRESS = settings.ALLOWED_ORIGINS[0]


@pytest.fixture(autouse=True)
def our_website_is(monkeypatch):
    monkeypatch.setattr(settings, "ALLOWED_ORIGINS", [OURS, STARTUP_ADDRESS])


@pytest.fixture
def db():
    """A fake database that notices if a refused request reached it."""
    fake = AsyncMock()
    fake.add = MagicMock()
    app.dependency_overrides[get_db] = lambda: fake
    yield fake
    app.dependency_overrides.pop(get_db, None)


def _small_app() -> FastAPI:
    small = FastAPI()
    small.add_middleware(OriginCheckMiddleware)
    small.add_api_route(
        "/thing", lambda: {"ok": True}, methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]
    )
    return small


def _send(method: str, **headers):
    """`origin=""` sends no usable Origin, like a request whose browser left it out."""
    return TestClient(_small_app(), headers=headers).request(method, "/thing")


# --- Every data-changing method ---------------------------------------------------------


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_each_data_changing_method_is_allowed_from_our_website(method):
    assert _send(method, origin=OURS).status_code == 200


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_each_data_changing_method_is_refused_from_another_site(method):
    res = _send(method, origin="https://evil.example")
    assert res.status_code == 403
    assert "Matsalya website" in res.json()["detail"]


# --- Exact addresses only: look-alikes fail ---------------------------------------------


@pytest.mark.parametrize(
    "lookalike",
    [
        "https://evil.matsalya.com",  # another subdomain of ours
        "https://www.matsalya.com.evil.com",  # our name at the start of someone else's
        "https://matsalya.com",  # the bare domain isn't on the list
        "http://www.matsalya.com",  # http instead of https
        "https://www.matsalya.com:8443",  # another port
        "null",  # a sandboxed frame or local file
    ],
)
def test_look_alike_addresses_are_refused(lookalike):
    assert _send("POST", origin=lookalike).status_code == 403


def test_our_address_matches_in_any_case_and_with_a_trailing_slash():
    assert _send("POST", origin="HTTPS://WWW.MATSALYA.COM/").status_code == 200


# --- No Origin: the Referer decides; with neither, refused ---------------------------------


def test_no_origin_but_a_referer_from_our_website_is_allowed():
    assert _send("POST", origin="", referer=f"{OURS}/admin/treatments").status_code == 200


def test_no_origin_and_a_foreign_referer_is_refused():
    assert _send("POST", origin="", referer="https://evil.example/page").status_code == 403


def test_no_origin_and_no_referer_is_refused():
    assert _send("POST", origin="").status_code == 403


# --- Reads and pre-flights are never refused -------------------------------------------------


@pytest.mark.parametrize("method", ["GET", "HEAD"])
def test_reads_work_without_any_origin(method):
    """The website's server reads the API with no Origin (public pages, previews)."""
    assert _send(method, origin="").status_code == 200


def test_a_cors_pre_flight_passes():
    """Browsers ask "may I?" (OPTIONS) before some saves; refusing it would break every save."""
    res = TestClient(app).options(
        "/api/v1/treatments/00000000-0000-0000-0000-000000000000",
        headers={
            "origin": STARTUP_ADDRESS,
            "access-control-request-method": "PATCH",
            "access-control-request-headers": "content-type",
        },
    )
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == STARTUP_ADDRESS


def test_options_is_never_refused_by_the_check():
    assert _send("OPTIONS", origin="https://evil.example").status_code != 403


# --- Login, logout and session refresh are covered -------------------------------------------


@pytest.mark.parametrize(
    "path", ["/api/v1/auth/login", "/api/v1/auth/logout", "/api/v1/auth/refresh"]
)
def test_login_logout_and_refresh_are_refused_from_another_site(path, db):
    res = TestClient(app, headers={"origin": "https://evil.example"}).post(
        path, json={"email": "staff@example.com", "password": "Any-Password-1"}
    )
    assert res.status_code == 403
    db.execute.assert_not_called()  # refused before it could log anyone in or out


# --- Public forms: our website only --------------------------------------------------------------


@pytest.mark.parametrize(
    "path", ["/api/v1/enquiries", "/api/v1/reviews", "/api/v1/events/call-click"]
)
def test_public_forms_sent_from_another_site_are_refused(path, db):
    res = TestClient(app, headers={"origin": "https://evil.example"}).post(path, json={})
    assert res.status_code == 403
    db.add.assert_not_called()


def test_public_forms_from_our_website_still_work(db):
    res = TestClient(app, headers={"origin": OURS}).post(
        "/api/v1/events/call-click",
        json={"channel": "phone_call", "source_page": "homepage"},
    )
    assert res.status_code == 201
