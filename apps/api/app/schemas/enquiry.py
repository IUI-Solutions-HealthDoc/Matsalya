import re
import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class EnquiryBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    phone: str = Field(min_length=7, max_length=50)
    email: str | None = Field(default=None, max_length=255)
    preferred_language: str = Field(default="English", max_length=50)
    message: str | None = Field(default=None, max_length=3000)
    source_page: str = Field(default="contact", max_length=255)
    treatment_id: uuid.UUID | None = None
    utm: dict[str, Any] | None = None

    @field_validator("email", mode="before")
    @classmethod
    def validate_email_optional(cls, v: Any) -> str | None:
        if v is None:
            return None
        if isinstance(v, str):
            v_str = v.strip()
            if not v_str:
                return None
            if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v_str):
                raise ValueError("Invalid email format.")
            return v_str
        return str(v)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        cleaned = re.sub(r"[\s\-\(\)\.]", "", v)
        digits = re.sub(r"\D", "", cleaned)
        if len(digits) < 7 or len(digits) > 15:
            raise ValueError("Phone number must contain between 7 and 15 digits.")
        return v.strip()


class EnquiryCreate(EnquiryBase):
    type: str = Field(default="appointment_request", max_length=50)
    consent_given_at: datetime
    consent_policy_version: int = Field(default=1, ge=1)
    honeypot: str | None = Field(default=None, max_length=100)
    turnstile_token: str | None = Field(default=None)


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
