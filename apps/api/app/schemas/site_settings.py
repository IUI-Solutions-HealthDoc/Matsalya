import re
import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.media import MediaRead


class SiteSettingsBase(BaseModel):
    hospital_name: str = Field(min_length=1, max_length=255)
    phone: str = Field(min_length=5, max_length=50)
    email: str = Field(min_length=3, max_length=255)
    emergency_phone: str | None = Field(default=None, max_length=50)
    address: str = Field(min_length=1)
    map_embed_url: str | None = None
    opd_timings: str = Field(min_length=1)
    art_registration_no: str = Field(min_length=1, max_length=100)
    social_links: dict[str, Any] | None = None
    accreditations: list[dict[str, Any]] | None = None
    seo_defaults: dict[str, Any] | None = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v_str = v.strip()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v_str):
            raise ValueError("Invalid email format.")
        return v_str


class SiteSettingsUpdate(BaseModel):
    hospital_name: str | None = Field(default=None, min_length=1, max_length=255)
    phone: str | None = Field(default=None, min_length=5, max_length=50)
    email: str | None = Field(default=None, min_length=3, max_length=255)
    emergency_phone: str | None = Field(default=None, max_length=50)
    address: str | None = Field(default=None, min_length=1)
    map_embed_url: str | None = None
    opd_timings: str | None = Field(default=None, min_length=1)
    art_registration_no: str | None = Field(default=None, min_length=1, max_length=100)
    logo_media_id: uuid.UUID | None = None
    favicon_media_id: uuid.UUID | None = None
    social_links: dict[str, Any] | None = None
    accreditations: list[dict[str, Any]] | None = None
    seo_defaults: dict[str, Any] | None = None

    @field_validator("email")
    @classmethod
    def validate_email_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v_str = v.strip()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v_str):
            raise ValueError("Invalid email format.")
        return v_str


class SiteSettingsRead(SiteSettingsBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    logo_media_id: uuid.UUID | None = None
    favicon_media_id: uuid.UUID | None = None
    logo_media: MediaRead | None = None
    favicon_media: MediaRead | None = None
    created_at: datetime
    updated_at: datetime
