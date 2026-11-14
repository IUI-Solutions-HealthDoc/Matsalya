import uuid

from sqlalchemy import ForeignKey, Index, Integer, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin


class FAQPlacement(Base, UUIDPrimaryKeyMixin):
    """Shows an FAQ on one page, at its own position there. No treatment = the FAQs page."""

    __tablename__ = "faq_placements"
    __table_args__ = (
        # An FAQ appears at most once per page (two indexes, since NULLs never clash in one)
        Index(
            "uq_faq_placements_treatment",
            "faq_id",
            "treatment_id",
            unique=True,
            postgresql_where=text("treatment_id IS NOT NULL"),
        ),
        Index(
            "uq_faq_placements_faqs_page",
            "faq_id",
            unique=True,
            postgresql_where=text("treatment_id IS NULL"),
        ),
    )

    faq_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("faqs.id", ondelete="CASCADE"), nullable=False
    )
    # RESTRICT: hard-deleting a treatment must not silently take its FAQs off its page
    treatment_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("treatments.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
