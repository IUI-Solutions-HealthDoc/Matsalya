"""create_faqs_table

Revision ID: b7e3f1a92c4d
Revises: ed41653a70d0
Create Date: 2026-11-12 10:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b7e3f1a92c4d"
down_revision: str | Sequence[str] | None = "ed41653a70d0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "faqs",
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("treatment_id", sa.UUID(), nullable=True),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["treatment_id"], ["treatments.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_faqs_deleted_at"), "faqs", ["deleted_at"], unique=False)
    op.create_index(op.f("ix_faqs_id"), "faqs", ["id"], unique=False)
    op.create_index(op.f("ix_faqs_status"), "faqs", ["status"], unique=False)
    op.create_index(op.f("ix_faqs_treatment_id"), "faqs", ["treatment_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_faqs_treatment_id"), table_name="faqs")
    op.drop_index(op.f("ix_faqs_status"), table_name="faqs")
    op.drop_index(op.f("ix_faqs_id"), table_name="faqs")
    op.drop_index(op.f("ix_faqs_deleted_at"), table_name="faqs")
    op.drop_table("faqs")
