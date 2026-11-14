"""faq_placements: an FAQ can be shown on several pages, each with its own order

Revision ID: 4f2a9c7d1e63
Revises: 20cf4f53f1ae
Create Date: 2026-11-14 10:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "4f2a9c7d1e63"
down_revision: str | Sequence[str] | None = "20cf4f53f1ae"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "faq_placements",
        sa.Column("faq_id", sa.UUID(), nullable=False),
        sa.Column("treatment_id", sa.UUID(), nullable=True),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(["faq_id"], ["faqs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["treatment_id"], ["treatments.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_faq_placements_id"), "faq_placements", ["id"])
    op.create_index(op.f("ix_faq_placements_treatment_id"), "faq_placements", ["treatment_id"])
    op.create_index(
        "uq_faq_placements_treatment",
        "faq_placements",
        ["faq_id", "treatment_id"],
        unique=True,
        postgresql_where=sa.text("treatment_id IS NOT NULL"),
    )
    op.create_index(
        "uq_faq_placements_faqs_page",
        "faq_placements",
        ["faq_id"],
        unique=True,
        postgresql_where=sa.text("treatment_id IS NULL"),
    )
    # Every existing FAQ keeps its one page and its position there
    op.execute(
        'INSERT INTO faq_placements (id, faq_id, treatment_id, "order") '
        'SELECT gen_random_uuid(), id, treatment_id, "order" FROM faqs'
    )
    op.drop_column("faqs", "treatment_id")  # also drops its index and foreign key
    op.drop_column("faqs", "order")


def downgrade() -> None:
    op.add_column("faqs", sa.Column("order", sa.Integer(), server_default="0", nullable=False))
    op.add_column(
        "faqs",
        sa.Column(
            "treatment_id",
            sa.UUID(),
            sa.ForeignKey("treatments.id", ondelete="RESTRICT", name="faqs_treatment_id_fkey"),
            nullable=True,
        ),
    )
    op.create_index(op.f("ix_faqs_treatment_id"), "faqs", ["treatment_id"])
    # Lossy: an FAQ on several pages keeps only one (the FAQs page if it's on it)
    op.execute(
        'UPDATE faqs SET treatment_id = p.treatment_id, "order" = p."order" FROM ('
        '  SELECT DISTINCT ON (faq_id) faq_id, treatment_id, "order" FROM faq_placements'
        "  ORDER BY faq_id, treatment_id NULLS FIRST"
        ") p WHERE p.faq_id = faqs.id"
    )
    op.alter_column("faqs", "order", server_default=None)
    op.drop_table("faq_placements")
