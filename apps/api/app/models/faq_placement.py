import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin

# The pages an FAQ can be shown on, besides treatment pages
STANDALONE_PAGES = ("faqs", "second-opinion")


class FAQPlacement(Base, UUIDPrimaryKeyMixin):
    """Shows an FAQ on one page, at its own position there.

    page is "faqs", "second-opinion" or "treatment"; only a "treatment" placement has a
    treatment_id (the database enforces this).
    """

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
            "uq_faq_placements_page",
            "faq_id",
            "page",
            unique=True,
            postgresql_where=text("treatment_id IS NULL"),
        ),
        CheckConstraint(
            "page IN ('faqs', 'second-opinion', 'treatment') "
            "AND (page = 'treatment') = (treatment_id IS NOT NULL)",
            name="ck_faq_placements_page",
        ),
    )

    faq_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("faqs.id", ondelete="CASCADE"), nullable=False
    )
    page: Mapped[str] = mapped_column(String(20), nullable=False)
    # RESTRICT: hard-deleting a treatment must not silently take its FAQs off its page
    treatment_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("treatments.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    @property
    def key(self) -> uuid.UUID | str:
        """The page it's on: a treatment's id, or "faqs" / "second-opinion"."""
        return self.treatment_id or self.page

    @classmethod
    def on(cls, page: uuid.UUID | str, order: int) -> "FAQPlacement":
        if isinstance(page, uuid.UUID):
            return cls(page="treatment", treatment_id=page, order=order)
        return cls(page=page, order=order)
