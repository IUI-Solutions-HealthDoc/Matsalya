import re
import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from email_validator import EmailNotValidError, validate_email
from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, field_validator

from app.schemas.person_name import letters_only

UTM_KEYS = ("utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content")
UTM_MAX_LENGTH = 100


def tracking_only(value: Any) -> dict[str, str] | None:
    """The ad-campaign labels to keep: the 5 standard utm keys, as short text. Anything else
    (an ad platform's own codes, long or odd values) is dropped, never refused: tracking data
    must not stop a patient's enquiry."""
    if not isinstance(value, dict):
        return None
    kept = {
        key: text.strip()
        for key, text in value.items()
        if key in UTM_KEYS
        and isinstance(text, str)
        and 0 < len(text.strip()) <= UTM_MAX_LENGTH
        and "\0" not in text  # the database can't store it (CLAUDE.md rule 14)
    }
    return kept or None


class EnquiryBase(BaseModel):
    name: Annotated[str, Field(min_length=1, max_length=255), AfterValidator(letters_only)]
    phone: str = Field(max_length=50)  # an Indian mobile, saved as its 10 digits
    email: str = Field(max_length=255)  # required: the visitor's auto-reply goes here
    preferred_language: str = Field(default="English", max_length=50)
    message: str | None = Field(default=None, max_length=3000)
    source_page: str = Field(default="contact", max_length=255)
    treatment_id: uuid.UUID | None = None
    utm: Annotated[dict[str, str] | None, BeforeValidator(tracking_only)] = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        try:  # checks the format only; no network lookup
            return validate_email(v.strip(), check_deliverability=False).normalized
        except EmailNotValidError:
            raise ValueError("Enter a valid email address, e.g. name@gmail.com.") from None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Indian mobiles only: 10 digits starting 6-9. A +91, 91 or 0 in front is removed."""
        digits = re.sub(r"[\s\-()]", "", v)
        digits = re.sub(r"^(?:\+?91|0)(?=\d{10}$)", "", digits)
        if not re.fullmatch(r"[6-9]\d{9}", digits):
            raise ValueError("Enter a 10-digit mobile number starting with 6, 7, 8 or 9.")
        return digits


class EnquiryCreate(EnquiryBase):
    type: str = Field(default="appointment_request", max_length=50)
    consent_given_at: datetime
    consent_policy_version: int = Field(default=1, ge=1)
    honeypot: str | None = Field(default=None, max_length=100)
    turnstile_token: str | None = Field(default=None, max_length=2048)


class EnquiryUpdate(BaseModel):
    status: Literal["new", "contacted", "closed", "spam"] | None = None
    notes: str | None = Field(default=None, max_length=5000)


class EnquiryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    type: str
    name: str
    phone: str
    email: str
    preferred_language: str
    message: str | None = None
    status: str
    notes: str | None = None
    source: str
    source_page: str
    treatment_id: uuid.UUID | None = None
    utm: dict[str, Any] | None = None
    consent_given_at: datetime
    consent_policy_version: int
    notified_at: datetime | None = None
    notification_status: str
    notification_attempts: int
    last_notification_error: str | None = None
    auto_reply_sent_at: datetime | None = None
    anonymized_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
