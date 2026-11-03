from typing import Any

from sqlalchemy import Boolean, Integer, String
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

    slug: Mapped[str] = mapped_column(String(255), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    sections: Mapped[list[Any] | None] = mapped_column(JSONB, nullable=True)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_medical: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_legal: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_description: Mapped[str | None] = mapped_column(String(500), nullable=True)
