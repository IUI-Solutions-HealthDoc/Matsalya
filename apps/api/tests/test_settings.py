import uuid
from datetime import UTC, datetime
from typing import cast
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import Index, Table

from app.core.database import get_db
from app.main import app
from app.models.media import Media
from app.models.site_settings import DEFAULT_SETTINGS_ID, SiteSettings
from app.schemas.site_settings import SiteSettingsRead, SiteSettingsUpdate
from app.services import revalidation
from tests.helpers import log_in


@pytest.fixture
def as_admin():
    log_in("admin")
    yield
    log_in(None)


def make_test_settings(**kwargs) -> SiteSettings:
    now = datetime.now(UTC)
    defaults = {
        "id": DEFAULT_SETTINGS_ID,
        "hospital_name": "Matsalya IVF Hospital",
        "phone": "+91 98765 43210",
        "email": "care@matsalyaivf.com",
        "emergency_phone": "+91 98765 43211",
        "address": "24 Rosewood Avenue, Sector 18, Noida, Uttar Pradesh 201301",
        "map_embed_url": "https://maps.google.com/embed",
        "opd_timings": "Monday to Saturday: 9:00 AM – 6:00 PM (IST)",
        "art_registration_no": "UP/ART/2023/00481",
        "logo_media_id": None,
        "favicon_media_id": None,
        "social_links": {
            "facebook": "https://facebook.com/matsalyaivf",
            "instagram": "https://instagram.com/matsalyaivf",
        },
        "accreditations": [{"name": "National ART Act Registered", "number": "UP/ART/2023/00481"}],
        "seo_defaults": {
            "meta_title": "Matsalya IVF Hospital",
            "meta_description": "Fertility care in Noida",
        },
        "created_at": now,
        "updated_at": now,
    }
    defaults.update(kwargs)
    settings = SiteSettings(**defaults)
    settings.logo_media = None
    settings.favicon_media = None
    return settings


# ------------------------------------------------------------------------------
# 1. Schema Validation Tests
# ------------------------------------------------------------------------------


def test_site_settings_schema_validation():
    settings = make_test_settings()
    read_obj = SiteSettingsRead.model_validate(settings)
    assert read_obj.hospital_name == "Matsalya IVF Hospital"
    assert read_obj.art_registration_no == "UP/ART/2023/00481"
    assert read_obj.phone == "+91 98765 43210"


def test_site_settings_invalid_email():
    with pytest.raises(ValidationError):
        SiteSettingsUpdate(email="invalid-email-string")


def test_site_settings_partial_update():
    update = SiteSettingsUpdate(phone="+91 99999 88888")
    assert update.phone == "+91 99999 88888"
    assert update.hospital_name is None
    dumped = update.model_dump(exclude_unset=True)
    assert dumped == {"phone": "+91 99999 88888"}


# ------------------------------------------------------------------------------
# 2. Endpoint Tests (GET /api/v1/settings)
# ------------------------------------------------------------------------------


def test_get_settings_auto_seeds_when_empty():
    mock_db = AsyncMock()

    # First execute returns None (no settings found)
    mock_empty_res = MagicMock()
    mock_empty_res.scalar_one_or_none.return_value = None

    # Second execute returns the seeded settings
    seeded = make_test_settings()
    mock_seeded_res = MagicMock()
    mock_seeded_res.scalar_one.return_value = seeded

    mock_db.execute.side_effect = [mock_empty_res, mock_seeded_res]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/settings")
        assert res.status_code == 200
        data = res.json()["data"]
        assert data["id"] == str(DEFAULT_SETTINGS_ID)
        assert data["art_registration_no"] == "UP/ART/2023/00481"
        assert data["hospital_name"] == "Matsalya IVF Hospital"
        assert mock_db.add.called
        assert mock_db.commit.called
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_get_settings_existing():
    mock_db = AsyncMock()
    existing = make_test_settings(hospital_name="Custom Hospital Name")
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = existing
    mock_db.execute.return_value = mock_res

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/settings")
        assert res.status_code == 200
        data = res.json()["data"]
        assert data["hospital_name"] == "Custom Hospital Name"
        assert not mock_db.add.called
    finally:
        app.dependency_overrides.pop(get_db, None)


# ------------------------------------------------------------------------------
# 3. Endpoint Tests (PUT / PATCH /api/v1/settings)
# ------------------------------------------------------------------------------


def test_update_settings_success(as_admin):
    mock_db = AsyncMock()
    existing = make_test_settings()

    mock_get_res = MagicMock()
    mock_get_res.scalar_one_or_none.return_value = existing

    # After update re-fetch
    updated_obj = make_test_settings(
        phone="+91 11111 22222",
        opd_timings="10:00 AM – 4:00 PM",
        art_registration_no="UP/ART/2026/99999",
    )
    mock_fetch_res = MagicMock()
    mock_fetch_res.scalar_one.return_value = updated_obj

    mock_db.execute.side_effect = [mock_get_res, mock_fetch_res]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        payload = {
            "phone": "+91 11111 22222",
            "opd_timings": "10:00 AM – 4:00 PM",
            "art_registration_no": "UP/ART/2026/99999",
        }
        res = client.put("/api/v1/settings", json=payload)
        assert res.status_code == 200
        data = res.json()["data"]
        assert data["phone"] == "+91 11111 22222"
        assert data["art_registration_no"] == "UP/ART/2026/99999"
        assert mock_db.commit.called
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_update_settings_with_invalid_logo_media(as_admin):
    mock_db = AsyncMock()
    existing = make_test_settings()

    mock_get_res = MagicMock()
    mock_get_res.scalar_one_or_none.return_value = existing

    # Media lookup returns None
    mock_media_res = MagicMock()
    mock_media_res.scalar_one_or_none.return_value = None

    mock_db.execute.side_effect = [mock_get_res, mock_media_res]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        fake_id = str(uuid.uuid4())
        res = client.put("/api/v1/settings", json={"logo_media_id": fake_id})
        assert res.status_code == 404
        assert f"Logo media asset with ID '{fake_id}' not found" in res.json()["detail"]
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_update_settings_with_valid_media(as_admin):
    mock_db = AsyncMock()
    existing = make_test_settings()

    mock_get_res = MagicMock()
    mock_get_res.scalar_one_or_none.return_value = existing

    media_id = uuid.uuid4()
    mock_media = Media(
        id=media_id,
        filename="logo.png",
        url="https://r2.matsalya.com/logo.png",
        key="logo.png",
        kind="image",
        mime_type="image/png",
        size=1024,
        created_at=datetime.now(UTC),
    )
    mock_media_res = MagicMock()
    mock_media_res.scalar_one_or_none.return_value = mock_media

    updated_obj = make_test_settings(logo_media_id=media_id)
    updated_obj.logo_media = mock_media

    mock_fetch_res = MagicMock()
    mock_fetch_res.scalar_one.return_value = updated_obj

    mock_db.execute.side_effect = [mock_get_res, mock_media_res, mock_fetch_res]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.patch("/api/v1/settings", json={"logo_media_id": str(media_id)})
        assert res.status_code == 200
        data = res.json()["data"]
        assert data["logo_media_id"] == str(media_id)
        assert data["logo_media"]["filename"] == "logo.png"
    finally:
        app.dependency_overrides.pop(get_db, None)


# ------------------------------------------------------------------------------
# 4. Model Indexes Test
# ------------------------------------------------------------------------------


def test_site_settings_model_indexes():
    table = cast(Table, SiteSettings.__table__)
    indexes = [ix for ix in table.indexes if isinstance(ix, Index)]
    indexed_col_names = {
        col.name
        for ix in indexes
        for col in ix.columns  # type: ignore[attr-defined]
    }
    assert "logo_media_id" in indexed_col_names
    assert "favicon_media_id" in indexed_col_names


def test_update_settings_schedules_revalidation(as_admin, monkeypatch):
    tags_scheduled = []

    def fake_schedule(bt, tags):
        tags_scheduled.extend(tags)

    monkeypatch.setattr(revalidation, "schedule", fake_schedule)

    mock_db = AsyncMock()
    existing = make_test_settings()
    mock_get_res = MagicMock()
    mock_get_res.scalar_one_or_none.return_value = existing
    mock_fetch_res = MagicMock()
    mock_fetch_res.scalar_one.return_value = existing

    mock_db.execute.side_effect = [mock_get_res, mock_fetch_res]
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.patch("/api/v1/settings", json={"phone": "+91 99999 88888"})
        assert res.status_code == 200
        assert "settings" in tags_scheduled
        assert "home" in tags_scheduled
    finally:
        app.dependency_overrides.pop(get_db, None)


ADMIN_SETTINGS_ROUTES = [
    ("PUT", "/api/v1/settings"),
    ("PATCH", "/api/v1/settings"),
]


@pytest.mark.parametrize(("method", "path"), ADMIN_SETTINGS_ROUTES)
def test_admin_settings_routes_need_login(method, path):
    log_in(None)
    res = TestClient(app).request(method, path, json={})
    assert res.status_code == 401


@pytest.mark.parametrize(("method", "path"), ADMIN_SETTINGS_ROUTES)
def test_admin_settings_routes_reject_non_admins(method, path):
    log_in("editor")
    res = TestClient(app).request(method, path, json={})
    assert res.status_code == 403


def test_public_get_settings_needs_no_login():
    log_in(None)
    mock_db = AsyncMock()
    existing = make_test_settings()
    mock_get_res = MagicMock()
    mock_get_res.scalar_one_or_none.return_value = existing
    mock_db.execute.return_value = mock_get_res

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        res = client.get("/api/v1/settings")
        assert res.status_code == 200
        assert res.json()["data"]["hospital_name"] == "Matsalya IVF Hospital"
    finally:
        app.dependency_overrides.pop(get_db, None)
