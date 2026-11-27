import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock

from fastapi.testclient import TestClient

from app.core.auth import get_current_user
from app.core.database import get_db
from app.main import app
from app.models.enquiry import Enquiry
from app.models.user import User


def make_test_user(**kwargs) -> User:
    now = datetime.now(UTC)
    defaults = {
        "id": uuid.uuid4(),
        "email": "admin@matsalya.com",
        "hashed_password": "hashed_secret",
        "full_name": "Hospital Administrator",
        "role": "admin",
        "is_active": True,
        "last_login_at": None,
        "created_at": now,
        "updated_at": now,
    }
    defaults.update(kwargs)
    return User(**defaults)


def make_test_enquiry(**kwargs) -> Enquiry:
    now = datetime.now(UTC)
    defaults = {
        "id": uuid.uuid4(),
        "type": "appointment_request",
        "name": "Ananya Roy",
        "phone": "+91 98765 00000",
        "email": "ananya@example.com",
        "preferred_language": "English",
        "message": "Consultation request",
        "status": "new",
        "notes": None,
        "source": "website",
        "source_page": "contact",
        "treatment_id": None,
        "utm": None,
        "consent_given_at": now,
        "consent_policy_version": 1,
        "notified_at": None,
        "notification_status": "pending",
        "notification_attempts": 0,
        "last_notification_error": None,
        "auto_reply_sent_at": None,
        "anonymized_at": None,
        "created_at": now,
        "updated_at": now,
    }
    defaults.update(kwargs)
    return Enquiry(**defaults)


def test_get_dashboard_summary_unauthorized():
    app.dependency_overrides.clear()
    client = TestClient(app)
    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 401


def test_get_dashboard_summary_success():
    admin = make_test_user()
    mock_db = AsyncMock()

    # scalar calls sequence:
    # 1. new_enquiries_count -> 3
    # 2. unnotified_enquiries_count -> 1
    # 3. call_clicks_14d_count -> 12
    # 4-5. blog_drafts (2), blog_pending_edits (0)
    # 6-7. treatment_drafts (1), treatment_pending_edits (0)
    # 8-9. story_drafts (0), story_pending_edits (0)
    # 10-11. page_drafts (0), page_pending_edits (1)
    # 12-13. stat_drafts (2), stat_pending_edits (0)
    # 14. failed_emails -> 1
    # 15. missing_alt_images -> 3
    mock_db.scalar = AsyncMock(side_effect=[3, 1, 12, 2, 0, 1, 0, 0, 0, 0, 1, 2, 0, 1, 3])

    # execute calls:
    # 1. recent_enquiries_stmt
    mock_enq = make_test_enquiry()
    enq_result = MagicMock()
    enq_result.scalars.return_value.all.return_value = [mock_enq]

    # 2. events_stmt
    events_result = MagicMock()
    now = datetime.now(UTC)
    events_result.scalars.return_value.all.return_value = [now]

    mock_db.execute = AsyncMock(side_effect=[enq_result, events_result])

    app.dependency_overrides[get_current_user] = lambda: admin
    app.dependency_overrides[get_db] = lambda: mock_db

    try:
        client = TestClient(app)
        response = client.get("/api/v1/dashboard/summary")
        assert response.status_code == 200

        data = response.json()["data"]
        assert "kpis" in data
        assert data["kpis"]["new_enquiries_count"] == 3
        assert data["kpis"]["unnotified_enquiries_count"] == 1
        assert data["kpis"]["call_clicks_14d_count"] == 12
        assert (
            data["kpis"]["drafts_and_pending_count"] == 6
        )  # 2 blog + 1 treatment + 1 page + 2 stat
        assert data["kpis"]["blog_drafts_count"] == 2
        assert data["kpis"]["treatment_drafts_count"] == 1
        assert data["kpis"]["story_drafts_count"] == 0
        assert data["kpis"]["page_drafts_count"] == 1
        assert data["kpis"]["stat_drafts_count"] == 2

        assert len(data["recent_enquiries"]) == 1
        assert data["recent_enquiries"][0]["name"] == "Ananya Roy"

        assert len(data["call_clicks_chart"]) == 14
        assert len(data["needs_attention"]) >= 2
        categories = [item["category"] for item in data["needs_attention"]]
        assert "email_failed" in categories
        assert "missing_alt" in categories
    finally:
        app.dependency_overrides.clear()


def test_dashboard_summary_needs_login():
    app.dependency_overrides.clear()
    client = TestClient(app)
    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 401
