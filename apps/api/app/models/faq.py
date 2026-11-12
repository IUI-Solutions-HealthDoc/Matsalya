import uuid

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin


class FAQ(Base, UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin):
    """A question and answer. No drafts: edits go live directly, so no PublishableMixin."""

    __tablename__ = "faqs"

    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)  # plain text
    category: Mapped[str] = mapped_column(String(50), default="general", nullable=False)
    # Empty = a global FAQ for /faqs; set = shown on that treatment's page.
    # RESTRICT: hard-deleting a treatment must not silently turn its FAQs global.
    treatment_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("treatments.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), default="draft", nullable=False, index=True
    )  # draft | published
