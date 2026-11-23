from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Review(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """A patient's review. Sent from the website as pending; an admin publishes it to the
    Homepage and/or the About page. No contact details are stored."""

    __tablename__ = "reviews"
    __table_args__ = (
        CheckConstraint("status IN ('pending', 'published')", name="ck_reviews_status"),
        CheckConstraint("rating IS NULL OR rating BETWEEN 1 AND 5", name="ck_reviews_rating"),
    )

    name: Mapped[str | None] = mapped_column(String(120), nullable=True)  # shown shortened
    body: Mapped[str] = mapped_column(Text, nullable=False)
    rating: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)  # 1-5 hearts
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False, index=True)
    on_homepage: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    on_about: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    consent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # Which consent wording was agreed to (CONSENT_WORDING in app/schemas/review.py)
    consent_version: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
