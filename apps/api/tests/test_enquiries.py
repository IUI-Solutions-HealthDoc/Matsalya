import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.database import get_db
from app.main import app
from app.models.enquiry import Enquiry
from app.models.treatment import Treatment
from app.schemas.enquiry import EnquiryCreate
from app.services.notifications import NotificationService, notification_service
from tests.helpers import has_condition, log_in


@pytest.fixture
def as_admin():
    log_in("admin")
    yield
    log_in(None)


# ------------------------------------------------------------------------------
# Fixtures and Helpers
# ------------------------------------------------------------------------------
def make_test_enquiry(**kwargs) -> Enquiry:
    now = datetime.now(UTC)
    defaults = {
        "id": uuid.uuid4(),
        "type": "appointment_request",
        "name": "Priya Sharma",
        "phone": "+91 98765 43210",
        "email": "priya.sharma@example.com",
        "preferred_language": "Hindi",
        "message": "Looking for IVF consultation after 3 years of trying.",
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


def current_policy_version(version: int | None = 1):
    """Patches the live privacy policy version that submissions are checked against."""
    return patch(
        "app.api.v1.enquiries.get_current_policy_version",
        new_callable=AsyncMock,
        return_value=version,
    )


# ------------------------------------------------------------------------------
# 1. Public Submission & Validation Tests
# ------------------------------------------------------------------------------


def test_submit_enquiry_success():
    """Verify successful consultation request submission returns 201 and enveloped data."""
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    # Rate limit check mock (no existing bucket)
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_scalar

    app.dependency_overrides[get_db] = lambda: mock_db
    client = TestClient(app)

    payload = {
        "type": "appointment_request",
        "name": "Ananya Verma",
        "phone": "+91 98111 22233",
        "email": "ananya@example.com",
        "preferred_language": "English",
        "message": "Interested in blastocyst culture details.",
        "source_page": "treatments/ivf",
        "consent_given_at": datetime.now(UTC).isoformat(),
        "consent_policy_version": 1,
    }

    with (
        current_policy_version(1),
        patch("app.api.v1.enquiries._dispatch_notifications_task", new_callable=AsyncMock),
    ):
        response = client.post("/api/v1/enquiries", json=payload)

    app.dependency_overrides.clear()

    assert response.status_code == 201
    data = response.json()["data"]
    assert data["name"] == "Ananya Verma"
    assert data["email"] == "ananya@example.com"
    assert data["status"] == "new"
    assert data["consent_policy_version"] == 1


@pytest.mark.parametrize("why", ["unknown", "deleted"])
def test_submit_enquiry_for_a_treatment_that_isnt_offered_is_refused(why):
    """A treatment page's form sends its treatment, which may be unknown or deleted since."""
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    mock_db.scalar.return_value = None  # no live treatment with that id
    app.dependency_overrides[get_db] = lambda: mock_db
    payload = {
        "name": "Ananya Verma",
        "phone": "+91 98111 22233",
        "email": "ananya@example.com",
        "treatment_id": str(uuid.uuid4()),
        "consent_given_at": datetime.now(UTC).isoformat(),
        "consent_policy_version": 1,
    }
    with current_policy_version(1):
        response = TestClient(app).post("/api/v1/enquiries", json=payload)
    app.dependency_overrides.clear()

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "treatment_unavailable"
    mock_db.add.assert_not_called()
    looked_up = mock_db.scalar.await_args.args[0]
    assert has_condition(looked_up, Treatment.deleted_at.is_(None))  # deleted ones don't count


def test_submit_enquiry_without_email_is_422():
    """The email is required: the visitor's auto-reply is sent to it."""
    payload = {
        "name": "Kavita Rao",
        "phone": "9988776655",
        "consent_given_at": datetime.now(UTC).isoformat(),
    }
    response = TestClient(app).post("/api/v1/enquiries", json=payload)
    assert response.status_code == 422


def enquiry_in(**overrides) -> EnquiryCreate:
    fields = {
        "name": "Kavita Rao",
        "phone": "9988776655",
        "email": "kavita@gmail.com",
        "consent_given_at": datetime.now(UTC),
    }
    return EnquiryCreate(**{**fields, **overrides})


def test_campaign_labels_are_saved_and_other_tracking_is_dropped_not_refused():
    """The 5 standard utm keys are kept; an ad platform's own codes and long values are dropped,
    and the patient's enquiry is still saved."""
    db = AsyncMock()
    db.add = MagicMock()
    app.dependency_overrides[get_db] = lambda: db
    payload = {
        "name": "Ananya Verma",
        "phone": "+91 98111 22233",
        "email": "ananya@example.com",
        "consent_given_at": datetime.now(UTC).isoformat(),
        "utm": {
            "utm_source": "google",
            "utm_medium": " cpc ",
            "utm_campaign": "ivf-noida",
            "gclid": "Cj0KCQiA",  # an ad platform's own code
            "utm_content": "x" * 101,  # too long
        },
    }
    try:
        with (
            current_policy_version(1),
            patch("app.api.v1.enquiries._dispatch_notifications_task", new_callable=AsyncMock),
        ):
            response = TestClient(app).post("/api/v1/enquiries", json=payload)
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 201
    saved = db.add.call_args.args[0]
    assert saved.utm == {"utm_source": "google", "utm_medium": "cpc", "utm_campaign": "ivf-noida"}


@pytest.mark.parametrize(
    "utm",
    [
        "utm_source=google",  # not a set of labels at all
        ["google"],
        {"utm_source": {"nested": "google"}},  # not text
        {"utm_source": 42},
        {"utm_source": "   "},  # empty
        {"utm_source": "goo\0gle"},  # the database can't store a null character
        {"fbclid": "IwAR3x"},  # only an ad platform's code
    ],
)
def test_tracking_that_is_all_unusable_is_dropped(utm):
    assert enquiry_in(utm=utm).utm is None


def test_a_campaign_label_of_exactly_100_characters_is_kept():
    assert enquiry_in(utm={"utm_term": "x" * 100}).utm == {"utm_term": "x" * 100}


@pytest.mark.parametrize("phone", ["9876543210", "+91 98765 43210", "919876543210", "09876543210"])
def test_phone_is_saved_as_ten_digits(phone):
    assert enquiry_in(phone=phone).phone == "9876543210"  # +91, 91 or 0 in front is removed


@pytest.mark.parametrize(
    "phone",
    [
        "5876543210",  # must start with 6, 7, 8 or 9
        "98765",  # too short
        "98765432101",  # 11 digits
        "98765abcde",  # letters
        "+44 7911 123456",  # not an Indian mobile
    ],
)
def test_phone_must_be_an_indian_mobile(phone):
    with pytest.raises(ValidationError):
        enquiry_in(phone=phone)


@pytest.mark.parametrize(
    "email", ["abc", "abc@abc", "a b@gmail.com", "a..b@gmail.com", "@gmail.com"]
)
def test_email_must_be_valid(email):
    with pytest.raises(ValidationError):
        enquiry_in(email=email)


def test_valid_email_is_accepted():
    assert enquiry_in(email="  priya.sharma@gmail.com ").email == "priya.sharma@gmail.com"


def test_submit_enquiry_validation_invalid_phone():
    """Verify phone numbers with fewer than 7 digits fail validation with 422."""
    client = TestClient(app)
    payload = {
        "name": "Tester",
        "phone": "123",  # Too short
        "email": "test@example.com",
        "consent_given_at": datetime.now(UTC).isoformat(),
    }
    response = client.post("/api/v1/enquiries", json=payload)
    assert response.status_code == 422


def test_submit_enquiry_validation_invalid_email():
    """Verify malformed email addresses fail validation with 422."""
    client = TestClient(app)
    payload = {
        "name": "Tester",
        "phone": "+91 98765 43210",
        "email": "invalid-email-address",
        "consent_given_at": datetime.now(UTC).isoformat(),
    }
    response = client.post("/api/v1/enquiries", json=payload)
    assert response.status_code == 422


def test_submit_enquiry_spam_honeypot_detection():
    """Verify that bots filling in the honeypot field are flagged as status='spam'."""
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_scalar

    app.dependency_overrides[get_db] = lambda: mock_db
    client = TestClient(app)

    payload = {
        "name": "Spam Bot",
        "phone": "9999999999",
        "email": "bot@spam.com",
        "message": "Buy cheap medications now",
        "honeypot": "https://malicious-link.com",  # Bot filled this
        "consent_given_at": datetime.now(UTC).isoformat(),
    }

    with (
        current_policy_version(1),
        patch.object(
            NotificationService, "process_enquiry_notifications", new_callable=AsyncMock
        ) as mock_notify,
    ):
        response = client.post("/api/v1/enquiries", json=payload)

    app.dependency_overrides.clear()

    assert response.status_code == 201
    assert response.json()["data"]["status"] == "spam"
    # Visitor notifications must NOT be triggered for spam submissions
    mock_notify.assert_not_called()


def _consent_payload(version: int) -> dict:
    return {
        "name": "Meera Iyer",
        "phone": "+91 98765 43210",
        "email": "meera@example.com",
        "consent_given_at": datetime.now(UTC).isoformat(),
        "consent_policy_version": version,
    }


@pytest.mark.parametrize(
    ("current", "status_code", "code"),
    [(2, 409, "consent_outdated"), (None, 503, "consent_unavailable")],
)
def test_submit_enquiry_rejects_consent_not_for_live_policy(current, status_code, code):
    """Consent must be for the published privacy policy version, or nothing is saved."""
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_scalar

    app.dependency_overrides[get_db] = lambda: mock_db
    with current_policy_version(current):
        response = TestClient(app).post("/api/v1/enquiries", json=_consent_payload(1))
    app.dependency_overrides.clear()

    assert response.status_code == status_code
    assert response.json()["error"]["code"] == code
    saved = [call.args[0] for call in mock_db.add.call_args_list]
    assert not any(isinstance(row, Enquiry) for row in saved)


def test_submit_enquiry_rejects_failed_turnstile():
    """Verify that failing Cloudflare Turnstile verification returns HTTP 400."""
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_scalar

    app.dependency_overrides[get_db] = lambda: mock_db
    client = TestClient(app)

    payload = _consent_payload(1)
    payload["turnstile_token"] = "invalid-turnstile-token"

    with current_policy_version(1):
        response = client.post("/api/v1/enquiries", json=payload)
    app.dependency_overrides.clear()

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "turnstile_failed"
    saved = [call.args[0] for call in mock_db.add.call_args_list]
    assert not any(isinstance(row, Enquiry) for row in saved)


# ------------------------------------------------------------------------------
# 2. Rate Limiting Tests
# ------------------------------------------------------------------------------


@pytest.mark.real_rate_limit
def test_submit_enquiry_rate_limit_exceeded():
    """Verify that exceeding rate limit threshold returns HTTP 429."""
    mock_db = AsyncMock()
    now = datetime.now(UTC)
    counted = MagicMock()
    counted.scalar_one.return_value = 6  # this IP's 6th request in the window
    mock_db.execute.return_value = counted

    app.dependency_overrides[get_db] = lambda: mock_db
    client = TestClient(app)

    payload = {
        "name": "Rapid Submitter",
        "phone": "+91 98765 43210",
        "email": "rapid@example.com",
        "consent_given_at": now.isoformat(),
    }

    response = client.post("/api/v1/enquiries", json=payload)
    app.dependency_overrides.clear()

    assert response.status_code == 429
    assert "Too many requests" in response.json()["detail"]


# ------------------------------------------------------------------------------
# 3. Privacy & DPDP Act Medical Compliance Tests
# ------------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_clinic_notification_excludes_sensitive_message_body():
    """
    CRITICAL MEDICAL PRIVACY TEST:
    Verify that clinic notification email NEVER includes the patient's free-text medical message.
    """
    sensitive_message = "I have severe endometriosis and two failed IVF cycles at clinic XYZ."
    enquiry = make_test_enquiry(message=sensitive_message)

    with patch.object(
        NotificationService, "_dispatch_email", new_callable=AsyncMock
    ) as mock_dispatch:
        mock_dispatch.return_value = True
        await notification_service.send_clinic_notification(enquiry)

        mock_dispatch.assert_called_once()
        _from, _to, _subject, body = mock_dispatch.call_args[1].values()

        # Sensitive medical message MUST NOT be present in email body
        assert sensitive_message not in body
        assert "endometriosis" not in body
        # Patient identifiers and security note must be present
        assert enquiry.name in body
        assert enquiry.phone in body
        assert "DPDP Act" in body


@pytest.mark.asyncio
async def test_visitor_auto_reply_confirmation():
    """Verify visitor auto-reply contains clinic reassurance and contact helpline."""
    enquiry = make_test_enquiry()

    with patch.object(
        NotificationService, "_dispatch_email", new_callable=AsyncMock
    ) as mock_dispatch:
        mock_dispatch.return_value = True
        await notification_service.send_auto_reply(enquiry)

        mock_dispatch.assert_called_once()
        _from, to_addr, subject, body = mock_dispatch.call_args[1].values()

        assert to_addr == enquiry.email
        assert "Consultation Request Received" in subject
        assert enquiry.name in body
        assert enquiry.phone in body
        assert "+91 98765 43210" in body


# ------------------------------------------------------------------------------
# 4. Admin Management Endpoints
# ------------------------------------------------------------------------------


def test_admin_list_enquiries(as_admin):
    """Verify admin can list enquiries with pagination."""
    mock_db = AsyncMock()
    fake_enquiries = [make_test_enquiry(name="Patient A"), make_test_enquiry(name="Patient B")]

    # Count mock
    count_mock = MagicMock()
    count_mock.scalar_one.return_value = 2

    # Items mock
    items_mock = MagicMock()
    items_mock.scalars.return_value.all.return_value = fake_enquiries

    mock_db.execute.side_effect = [count_mock, items_mock]

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        response = client.get("/api/v1/enquiries?page=1&page_size=10")
        assert response.status_code == 200
        payload = response.json()
        assert len(payload["data"]) == 2
        assert payload["meta"]["total"] == 2
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_admin_get_enquiry_detail(as_admin):
    """Verify admin can retrieve a single enquiry detail."""
    enquiry = make_test_enquiry()
    mock_db = AsyncMock()
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = enquiry
    mock_db.execute.return_value = mock_scalar

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        response = client.get(f"/api/v1/enquiries/{enquiry.id}")
        assert response.status_code == 200
        assert response.json()["data"]["id"] == str(enquiry.id)
        assert response.json()["data"]["name"] == enquiry.name
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_admin_update_enquiry_status(as_admin):
    """Verify admin can update enquiry status to 'contacted'."""
    enquiry = make_test_enquiry()
    mock_db = AsyncMock()
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = enquiry
    mock_db.execute.return_value = mock_scalar
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        patch_payload = {
            "status": "contacted",
            "notes": "Called patient; scheduled for Saturday 11am.",
        }
        response = client.patch(f"/api/v1/enquiries/{enquiry.id}", json=patch_payload)
        assert response.status_code == 200
        assert enquiry.status == "contacted"
        assert enquiry.notes == "Called patient; scheduled for Saturday 11am."
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_admin_anonymize_enquiry(as_admin):
    """Verify patient data anonymization purges personal details and sets anonymized_at."""
    enquiry = make_test_enquiry(name="Meera Joshi", phone="+91 99999 88888")
    mock_db = AsyncMock()
    mock_scalar = MagicMock()
    mock_scalar.scalar_one_or_none.return_value = enquiry
    mock_db.execute.return_value = mock_scalar
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        response = client.post(f"/api/v1/enquiries/{enquiry.id}/anonymize")
        assert response.status_code == 200
        assert enquiry.name == "[Redacted]"
        assert enquiry.phone == "[Redacted]"
        assert enquiry.message is None
        assert enquiry.anonymized_at is not None
    finally:
        app.dependency_overrides.pop(get_db, None)


ADMIN_ENQUIRIES_ROUTES = [
    ("GET", "/api/v1/enquiries"),
    ("GET", "/api/v1/enquiries/{id}"),
    ("PATCH", "/api/v1/enquiries/{id}"),
    ("POST", "/api/v1/enquiries/{id}/anonymize"),
]


@pytest.mark.parametrize(("method", "path"), ADMIN_ENQUIRIES_ROUTES)
def test_admin_enquiries_routes_need_login(method, path):
    log_in(None)
    url = path.replace("{id}", str(uuid.uuid4()))
    res = TestClient(app).request(method, url, json={})
    assert res.status_code == 401


@pytest.mark.parametrize(("method", "path"), ADMIN_ENQUIRIES_ROUTES)
def test_admin_enquiries_routes_reject_editors(method, path):
    log_in("editor")
    url = path.replace("{id}", str(uuid.uuid4()))
    res = TestClient(app).request(method, url, json={})
    assert res.status_code == 403


# ------------------------------------------------------------------------------
# 5. Conversion Event (Call Click) Tests
# ------------------------------------------------------------------------------


def test_record_call_click_event():
    """Verify recording call click conversion events returns 201."""
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()

    app.dependency_overrides[get_db] = lambda: mock_db
    client = TestClient(app)

    payload = {
        "channel": "phone_call",
        "source_page": "homepage",
        "treatment_slug": "ivf-icsi",
    }
    response = client.post("/api/v1/events/call-click", json=payload)
    app.dependency_overrides.clear()

    assert response.status_code == 201
    assert response.json()["data"]["channel"] == "phone_call"


def test_submit_enquiry_rejects_oversized_turnstile_token():
    mock_db = AsyncMock()
    app.dependency_overrides[get_db] = lambda: mock_db
    client = TestClient(app)

    response = client.post(
        "/api/v1/enquiries",
        json={
            "name": "Ananya Verma",
            "phone": "+91 98111 22233",
            "email": "ananya@example.com",
            "consent_given_at": datetime.now(UTC).isoformat(),
            "consent_policy_version": 1,
            "turnstile_token": "x" * 2049,
        },
    )
    app.dependency_overrides.clear()
    assert response.status_code == 422
