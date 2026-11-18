from typing import Any

from sqlalchemy import Boolean, Index, Integer, String, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import (
    Base,
    LegalReviewMixin,
    PublishableMixin,
    SoftDeleteMixin,
    TimestampMixin,
    UUIDPrimaryKeyMixin,
)


class Page(
    Base, UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin, LegalReviewMixin
):
    __tablename__ = "pages"
    __table_args__ = (
        # Slug is unique among live rows only, so a soft-deleted page's slug can be reused
        Index(
            "uq_pages_slug_active",
            "slug",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )

    slug: Mapped[str] = mapped_column(String(255), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    # Extra parts by name, e.g. {"steps": [...]} on the Second Opinion page
    sections: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_medical: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_legal: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_description: Mapped[str | None] = mapped_column(String(500), nullable=True)
