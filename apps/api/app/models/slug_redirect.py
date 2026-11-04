from datetime import datetime

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin, utc_now


class SlugRedirect(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "slug_redirects"

    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)
    old_slug: Mapped[str] = mapped_column(String(255), nullable=False)
    new_slug: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
