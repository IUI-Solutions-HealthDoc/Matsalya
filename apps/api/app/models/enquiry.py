import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Enquiry(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """
    Book Your Consultation submission (website only).
    DPDP Act Compliance: Free-text message is treated as sensitive medical info
    and must never be logged or included in email notifications.
    Personal details are purged when anonymized.
    """

    __tablename__ = "enquiries"

    type: Mapped[str] = mapped_column(String(50), default="appointment_request", nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    preferred_language: Mapped[str] = mapped_column(String(50), default="English", nullable=False)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(
        String(20), default="new", nullable=False, index=True
    )  # new | contacted | closed | spam
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    source: Mapped[str] = mapped_column(String(50), default="website", nullable=False)
    source_page: Mapped[str] = mapped_column(String(255), default="contact", nullable=False)
    treatment_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("treatments.id", ondelete="SET NULL"), nullable=True
    )
    utm: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)

    consent_given_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    consent_policy_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    notified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    notification_status: Mapped[str] = mapped_column(
        String(20), default="pending", nullable=False
    )  # pending | sent | failed
    notification_attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_notification_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    auto_reply_sent_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    anonymized_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
