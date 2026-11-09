from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin, utc_now


class ConversionEvent(Base, UUIDPrimaryKeyMixin):
    """
    Tracks call click and consultation conversion events.
    """

    __tablename__ = "conversion_events"

    channel: Mapped[str] = mapped_column(String(50), default="phone_call", nullable=False)
    source_page: Mapped[str | None] = mapped_column(String(255), nullable=True)
    treatment_slug: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, server_default=func.now(), nullable=False
    )
