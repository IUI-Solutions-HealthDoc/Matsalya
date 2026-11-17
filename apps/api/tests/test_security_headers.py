from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings, settings
from app.main import SecurityHeadersMiddleware, app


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


def test_hsts_header_in_production(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")

    test_app = FastAPI()
    test_app.add_middleware(SecurityHeadersMiddleware)

    @test_app.get("/test")
    def sample():
        return {"status": "ok"}

    client = TestClient(test_app)
    response = client.get("/test")
    assert response.status_code == 200
    assert "Strict-Transport-Security" in response.headers
    assert "max-age=31536000" in response.headers["Strict-Transport-Security"]


def test_docs_gating_logic():
    # Production environment disables interactive docs
    prod_settings = Settings(ENVIRONMENT="production", ENABLE_DOCS=True)
    assert not (prod_settings.ENABLE_DOCS and prod_settings.ENVIRONMENT != "production")

    # Explicit disable disables interactive docs
    disabled_settings = Settings(ENVIRONMENT="development", ENABLE_DOCS=False)
    assert not (disabled_settings.ENABLE_DOCS and disabled_settings.ENVIRONMENT != "production")

    # Development with ENABLE_DOCS=True allows interactive docs
    dev_settings = Settings(ENVIRONMENT="development", ENABLE_DOCS=True)
    assert dev_settings.ENABLE_DOCS and dev_settings.ENVIRONMENT != "production"
