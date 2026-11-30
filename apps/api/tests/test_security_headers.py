from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings, settings
from app.main import SecurityHeadersMiddleware, app
from tests.test_production_settings import SAFE_PRODUCTION


def test_security_headers_present():
    client = TestClient(app)
    response = client.get("/api/v1/health")
    assert response.status_code == 200

    headers = response.headers
    assert headers["X-Content-Type-Options"] == "nosniff"
    assert headers["X-Frame-Options"] == "DENY"
    assert headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert "camera=()" in headers["Permissions-Policy"]
    assert "microphone=()" in headers["Permissions-Policy"]
    assert "geolocation=()" in headers["Permissions-Policy"]


def _headers_when(monkeypatch, **overrides):
    for name, value in overrides.items():
        monkeypatch.setattr(settings, name, value)
    test_app = FastAPI()
    test_app.add_middleware(SecurityHeadersMiddleware)

    @test_app.get("/test")
    def sample():
        return {"status": "ok"}

    return TestClient(test_app).get("/test").headers


def test_hsts_in_production_is_one_week_for_this_host_only(monkeypatch):
    hsts = _headers_when(monkeypatch, ENVIRONMENT="production")["Strict-Transport-Security"]
    assert hsts == "max-age=604800"  # no includeSubDomains or preload for now


def test_no_hsts_outside_production(monkeypatch):
    headers = _headers_when(monkeypatch, ENVIRONMENT="development", COOKIE_SECURE=True)
    assert "Strict-Transport-Security" not in headers


def test_docs_gating_logic():
    # Production environment disables interactive docs
    prod_settings = Settings(_env_file=None, **SAFE_PRODUCTION, ENABLE_DOCS=True)
    assert not (prod_settings.ENABLE_DOCS and prod_settings.ENVIRONMENT != "production")

    # Explicit disable disables interactive docs
    disabled_settings = Settings(ENVIRONMENT="development", ENABLE_DOCS=False)
    assert not (disabled_settings.ENABLE_DOCS and disabled_settings.ENVIRONMENT != "production")

    # Development with ENABLE_DOCS=True allows interactive docs
    dev_settings = Settings(ENVIRONMENT="development", ENABLE_DOCS=True)
    assert dev_settings.ENABLE_DOCS and dev_settings.ENVIRONMENT != "production"
