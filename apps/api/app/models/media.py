import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, UUIDPrimaryKeyMixin, utc_now


class Media(Base, UUIDPrimaryKeyMixin):
    """
    Object storage media record (images & documents).
    Files are stored in S3/MinIO/Cloudflare R2, and metadata is tracked here.
    """

    __tablename__ = "media"

    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str] = mapped_column(String(1024), nullable=False)
    key: Mapped[str] = mapped_column(String(512), unique=True, nullable=False, index=True)
    kind: Mapped[str] = mapped_column(
        String(50), default="image", nullable=False
    )  # 'image' | 'document'
    alt_text: Mapped[str | None] = mapped_column(String(500), nullable=True)  # Required for images
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    size: Mapped[int] = mapped_column(Integer, nullable=False)  # File size in bytes
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)  # Populated for images
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)  # Populated for images

    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), nullable=True
    )  # Reference to User.id (nullable for initial seeding or guest CLI)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, server_default=func.now(), nullable=False
    )

    # Relationships (Deletion blocked if referenced - ON DELETE RESTRICT)
    attachments: Mapped[list["MediaAttachment"]] = relationship(
        "MediaAttachment", back_populates="media"
    )


class MediaAttachment(Base, UUIDPrimaryKeyMixin):
    """
    Polymorphic link between a Media asset and a domain entity
    (e.g. Treatment hero/gallery, Page gallery, Facility tour).
    """

    __tablename__ = "media_attachments"

    media_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("media.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    entity_type: Mapped[str] = mapped_column(
        String(50), nullable=False, index=True
    )  # 'treatment', 'page', 'facility', etc.
    entity_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    category: Mapped[str] = mapped_column(
        String(50), default="gallery", nullable=False
    )  # 'gallery', 'hero', 'badge', etc.
    caption: Mapped[str | None] = mapped_column(Text, nullable=True)
    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # Relationship to Media
    media: Mapped["Media"] = relationship("Media", back_populates="attachments")
