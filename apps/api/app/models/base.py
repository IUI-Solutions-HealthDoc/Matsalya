import uuid
from datetime import datetime, timezone
from typing import Optional, Any, Dict
from sqlalchemy import DateTime, func, Integer, Boolean, String
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy 2.0 models."""
    pass


class UUIDPrimaryKeyMixin:
    """Provides a UUID primary key default."""
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True
    )


class TimestampMixin:
    """Provides timezone-aware created_at and updated_at timestamps."""
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        server_default=func.now(),
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        server_default=func.now(),
        onupdate=utc_now,
        nullable=False
    )


class SoftDeleteMixin:
    """Provides soft-delete capability via deleted_at."""
    deleted_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        default=None,
        index=True
    )

    @property
    def is_deleted(self) -> bool:
        return self.deleted_at is not None


class PublishableMixin:
    """
    Shared attributes for all publishable CMS content models:
    Treatment, SuccessStory, SuccessRate, BlogPost, FAQ, Page, SiteStat.
    """
    status: Mapped[str] = mapped_column(
        String(20),
        default="draft",
        nullable=False,
        index=True
    )  # draft | in_review | published | archived
    published_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )
    pending_changes: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSONB,
        nullable=True,
        default=None
    )
    pending_changes_approved: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False
    )
    scheduled_publish_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )
    lock_version: Mapped[int] = mapped_column(
        Integer,
        default=1,
        nullable=False
    )  # Incremented on each update to prevent concurrent editing collisions


class MedicalReviewMixin:
    """Medical review verification confirmed by Admin (no individual doctor names)."""
    clinical_review_verified: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False
    )
    last_reviewed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )


class LegalReviewMixin:
    """Legal review verification for privacy policy and terms pages."""
    legal_reviewed_by: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True
    )
    legal_reviewed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

