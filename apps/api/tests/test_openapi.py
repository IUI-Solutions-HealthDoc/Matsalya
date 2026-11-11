from app.main import app


def test_openapi_schema_builds():
    # `make generate-client` depends on this; a broken schema would fail CI's drift check
    assert "/api/v1/health" in app.openapi()["paths"]
