from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.faq_placement import FAQPlacement


class FAQ(Base, UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin):
    """A question and answer. No drafts: edits go live directly, so no PublishableMixin."""

    __tablename__ = "faqs"

    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)  # plain text
    category: Mapped[str] = mapped_column(String(50), default="general", nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), default="draft", nullable=False, index=True
    )  # draft | published
    # The pages it's shown on; always loaded with the FAQ ("selectin" works with async)
    placements: Mapped[list[FAQPlacement]] = relationship(
        lazy="selectin", cascade="all, delete-orphan"
    )
