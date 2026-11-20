import uuid
from typing import TYPE_CHECKING, Any

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Text, text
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


class Treatment(Base, UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin):
    __tablename__ = "treatments"
    __table_args__ = (
        # Slug is unique among live rows only, so a soft-deleted treatment's slug can be reused
        Index(
            "uq_treatments_slug_active",
            "slug",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
        CheckConstraint(
            "category IS NULL OR category IN ('women', 'men', 'advanced')",
            name="ck_treatments_category",
        ),
    )

    slug: Mapped[str] = mapped_column(String(255), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    short_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # The treatments hub groups treatments by this: For women / For men / Advanced (empty = Other)
    category: Mapped[str | None] = mapped_column(String(20), nullable=True)

    featured_media_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("media.id", ondelete="RESTRICT"), nullable=True
    )
    # lazy="raise": callers must selectinload() it; async sessions can't lazy-load
    featured_media: Mapped["Media | None"] = relationship("Media", lazy="raise")

    who_its_for: Mapped[list[dict[str, Any]] | None] = mapped_column(JSONB, nullable=True)
    process_steps: Mapped[list[dict[str, Any]] | None] = mapped_column(JSONB, nullable=True)
    body: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)

    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_description: Mapped[str | None] = mapped_column(Text, nullable=True)
