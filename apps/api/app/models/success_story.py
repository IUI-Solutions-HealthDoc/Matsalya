import uuid
from datetime import date
from typing import TYPE_CHECKING, Any

from sqlalchemy import Boolean, Date, ForeignKey, Index, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import (
    Base,
    PublishableMixin,
    SoftDeleteMixin,
    TimestampMixin,
    UUIDPrimaryKeyMixin,
)

if TYPE_CHECKING:
    from app.models.media import Media
    from app.models.treatment import Treatment


class SuccessStory(Base, UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin):
    __tablename__ = "success_stories"
    __table_args__ = (
        # Slug is unique among live rows only, so a soft-deleted story's slug can be reused
        Index(
            "uq_success_stories_slug_active",
            "slug",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )

    slug: Mapped[str] = mapped_column(String(255), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    patient_names: Mapped[str | None] = mapped_column(String(255), nullable=True)
    content: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)

    treatment_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("treatments.id", ondelete="SET NULL"), nullable=True
    )
    # lazy="raise": callers must selectinload() these; async sessions can't lazy-load
    treatment: Mapped["Treatment | None"] = relationship("Treatment", lazy="raise")

    featured_media_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("media.id", ondelete="RESTRICT"), nullable=True
    )
    featured_media: Mapped["Media | None"] = relationship("Media", lazy="raise")

    video_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    consent_obtained: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    consent_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    consent_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
