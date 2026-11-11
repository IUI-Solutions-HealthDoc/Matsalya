import uuid
from typing import Any

from sqlalchemy import ForeignKey, Index, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import (
    Base,
    PublishableMixin,
    SoftDeleteMixin,
    TimestampMixin,
    UUIDPrimaryKeyMixin,
)


class BlogPost(Base, UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, PublishableMixin):
    """
    Blog article knowledge hub entity.
    Supports draft vs. published states, cover media integration,
    author attribution (defaulting to 'Clinic medical team'), and SEO metadata.
    """

    __tablename__ = "blog_posts"
    __table_args__ = (
        # Slug is unique among live rows only, so a soft-deleted post's slug can be reused
        Index(
            "uq_blog_posts_slug_active",
            "slug",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )

    slug: Mapped[str] = mapped_column(String(255), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    content: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)

    cover_media_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("media.id", ondelete="RESTRICT"), nullable=True, index=True
    )

    category: Mapped[str] = mapped_column(
        String(100), default="ivf_basics", nullable=False, index=True
    )
    author_name: Mapped[str | None] = mapped_column(String(255), nullable=True)

    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    cover_media: Mapped[Any | None] = relationship("Media", foreign_keys=[cover_media_id])

    @property
    def display_author(self) -> str:
        """Returns author name or defaults to Clinic medical team if empty."""
        return (
            self.author_name.strip()
            if self.author_name and self.author_name.strip()
            else "Clinic medical team"
        )
