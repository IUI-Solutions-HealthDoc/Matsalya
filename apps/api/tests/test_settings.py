import time
import uuid
from datetime import UTC, datetime
from typing import cast
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import Index, Table

from app.api.v1.settings import MAP_HELP
from app.core.database import get_db
from app.main import app
from app.models.media import Media
from app.models.site_settings import DEFAULT_SETTINGS_ID, SiteSettings
from app.schemas.site_settings import SiteSettingsRead, SiteSettingsUpdate
from app.services import revalidation
from tests.helpers import IMAGE_ONLY, library_file, log_in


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


def save_branding(field: str, media: Media | None, media_id: uuid.UUID):
    """PATCHes one branding picture; the fake database finds `media` (or nothing) for it."""
    saved = make_test_settings(**{field: media_id})
    setattr(saved, field.removesuffix("_id"), media)
    mock_db = AsyncMock()
    mock_db.execute.side_effect = [
        MagicMock(scalar_one_or_none=MagicMock(return_value=make_test_settings())),
        MagicMock(scalar_one=MagicMock(return_value=saved)),
    ]
    mock_db.get.return_value = media
    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        return TestClient(app).patch("/api/v1/settings", json={field: str(media_id)}), mock_db
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_update_settings_with_invalid_logo_media(as_admin):
    res, db = save_branding("logo_media_id", None, uuid.uuid4())  # not in the library
    assert res.status_code == 422
    assert res.json()["detail"] == IMAGE_ONLY
    db.commit.assert_not_awaited()


@pytest.mark.parametrize("field", ["logo_media_id", "favicon_media_id"])
def test_update_settings_with_valid_media(as_admin, field):
    media = library_file("image")
    res, db = save_branding(field, media, media.id)
    assert res.status_code == 200, res.text
    data = res.json()["data"]
    assert data[field] == str(media.id)
    assert data[field.removesuffix("_id")]["filename"] == "clinic.jpg"
    db.commit.assert_awaited_once()


@pytest.mark.parametrize("field", ["logo_media_id", "favicon_media_id"])
def test_a_pdf_is_refused_as_logo_or_favicon(as_admin, field):
    pdf = library_file("document")
    res, db = save_branding(field, pdf, pdf.id)
    assert res.status_code == 422
    assert res.json()["detail"] == IMAGE_ONLY
    db.commit.assert_not_awaited()


# --- The Contact page map: only a Google Maps embed link is kept --------------------------

MAP = "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3503.2!2d77.326!3d28.57!5e0!3m2!1sen!2sin"
OLD_MAP = "https://www.google.com/maps/embed?pb=!1m2!1sold"


def save_settings(changes: dict, map_before: str | None = OLD_MAP):
    """PATCHes Site Settings; returns the reply, the fake database and the settings as saved."""
    current = make_test_settings(map_embed_url=map_before)
    db = AsyncMock()
    db.execute.side_effect = [
        MagicMock(scalar_one_or_none=MagicMock(return_value=current)),
        MagicMock(scalar_one=MagicMock(return_value=current)),
    ]
    app.dependency_overrides[get_db] = lambda: db
    try:
        return TestClient(app).patch("/api/v1/settings", json=changes), db, current
    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest.mark.parametrize(
    "pasted",
    [
        MAP,  # just the link
        f'<iframe src="{MAP.replace("&", "&amp;")}&amp;z=1" width="600" style="border:0;"></iframe>',
    ],
)
def test_a_google_map_link_or_its_embed_code_is_saved_as_the_link(as_admin, pasted):
    res, _, saved = save_settings({"map_embed_url": pasted})
    assert res.status_code == 200, res.text
    expected = MAP + "&z=1" if "<iframe" in pasted else MAP
    assert saved.map_embed_url == expected


@pytest.mark.parametrize(
    "pasted",
    [
        "https://evil.example.com/maps/embed?pb=x",  # another site
        "https://www.google.com.evil.com/maps/embed?pb=x",  # a lookalike address
        "http://www.google.com/maps/embed?pb=x",  # not https
        "https://www.google.com/maps/place/Noida",  # a normal Maps link, not an embed
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "https://www.google.com/maps/embed?pb=a b",  # spaces
        'https://www.google.com/maps/embed?pb=a"onload="alert(1)',  # quotes
        pytest.param("https://www.google.com/maps/embed?pb=" + "x" * 100_000, id="extremely-long"),
    ],
)
def test_anything_else_is_refused_and_nothing_is_saved(as_admin, pasted):
    started = time.perf_counter()
    res, db, saved = save_settings({"map_embed_url": pasted})
    assert time.perf_counter() - started < 2  # refused quickly, even when huge
    assert res.status_code == 422
    assert res.json()["detail"] == MAP_HELP
    assert saved.map_embed_url == OLD_MAP
    db.commit.assert_not_awaited()


@pytest.mark.parametrize("pasted", ["", "   ", None])
def test_an_empty_box_clears_the_map(as_admin, pasted):
    res, _, saved = save_settings({"map_embed_url": pasted})
    assert res.status_code == 200 and saved.map_embed_url is None


def test_saving_other_settings_leaves_the_map_alone(as_admin):
    res, _, saved = save_settings({"opd_timings": "Monday to Saturday: 9 AM – 5 PM"})
    assert res.status_code == 200 and saved.map_embed_url == OLD_MAP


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
def test_admin_settings_routes_reject_editors(method, path):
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
