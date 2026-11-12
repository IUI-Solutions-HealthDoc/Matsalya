import uuid
from typing import Any

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

DEFAULT_SETTINGS_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")


class SiteSettings(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """
    Singleton configuration model storing clinic-wide operational,
    compliance (ART Act 2021), contact, and branding metadata.
    Guaranteed exactly one row.
    """

    __tablename__ = "site_settings"

    hospital_name: Mapped[str] = mapped_column(
        String(255), default="Matsalya IVF Hospital", nullable=False
    )
    phone: Mapped[str] = mapped_column(String(50), default="+91 98765 43210", nullable=False)
    email: Mapped[str] = mapped_column(String(255), default="care@matsalyaivf.com", nullable=False)
    emergency_phone: Mapped[str | None] = mapped_column(
        String(50), default="+91 98765 43211", nullable=True
    )
    address: Mapped[str] = mapped_column(
        Text,
        default="24 Rosewood Avenue, Sector 18, Noida, Uttar Pradesh 201301",
        nullable=False,
    )
    map_embed_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    opd_timings: Mapped[str] = mapped_column(
        Text,
        default="Monday to Saturday: 9:00 AM – 6:00 PM (IST)\nSunday: Emergency embryology only",
        nullable=False,
    )

    # Legal & Compliance (Mandatory National ART Act 2021)
    art_registration_no: Mapped[str] = mapped_column(
        String(100), default="UP/ART/2023/00481", nullable=False
    )

    # Branding Media Foreign Keys
    logo_media_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("media.id", ondelete="RESTRICT"), nullable=True, index=True
    )
    favicon_media_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("media.id", ondelete="RESTRICT"), nullable=True, index=True
    )

    # Extensible JSON fields
    social_links: Mapped[dict[str, Any] | None] = mapped_column(
        JSONB,
        default=lambda: {
            "facebook": "https://facebook.com/matsalyaivf",
            "instagram": "https://instagram.com/matsalyaivf",
            "youtube": "https://youtube.com/@matsalyaivf",
            "linkedin": "https://linkedin.com/company/matsalyaivf",
        },
        nullable=True,
    )
    accreditations: Mapped[list[dict[str, Any]] | None] = mapped_column(
        JSONB,
        default=lambda: [
            {"name": "National ART Act Registered", "number": "UP/ART/2023/00481"},
            {"name": "ISAR Quality Standards", "number": "ISAR-2024-88"},
        ],
        nullable=True,
    )
    seo_defaults: Mapped[dict[str, Any] | None] = mapped_column(
        JSONB,
        default=lambda: {
            "meta_title": "Matsalya IVF Hospital | World-Class Fertility Care in Noida",
            "meta_description": "Accessible and world-class fertility care. Advanced embryology cleanroom laboratories, ethical care, and transparent clinical guidance.",
        },
        nullable=True,
    )

    # Relationships
    logo_media: Mapped[Any | None] = relationship("Media", foreign_keys=[logo_media_id])
    favicon_media: Mapped[Any | None] = relationship("Media", foreign_keys=[favicon_media_id])
