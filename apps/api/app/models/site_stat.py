from datetime import datetime

from sqlalchemy import DateTime, Index, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import (
    Base,
    PublishableMixin,
    SoftDeleteMixin,
    TimestampMixin,
    UUIDPrimaryKeyMixin,
)


class SiteStat(Base, UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin):
    """A verified number for the homepage, e.g. "5,000+ babies born"."""

    __tablename__ = "site_stats"
    __table_args__ = (
        # Unique among live stats, so a deleted stat's key can be reused
        Index(
            "uq_site_stats_key_active",
            "key",
            unique=True,
            postgresql_where=text("deleted_at IS NULL AND key IS NOT NULL"),
        ),
    )

    # Optional fixed name for stats used in set places, e.g. the homepage badge ("patient-rating")
    key: Mapped[str | None] = mapped_column(String(50), nullable=True)
    label: Mapped[str] = mapped_column(String(255), nullable=False)
    value: Mapped[str] = mapped_column(String(50), nullable=False)  # text: "5,000+", "65%"
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Internal only: where the number comes from and when it was last checked
    source_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
