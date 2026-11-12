"""create_site_stats_table

Revision ID: c41d8a6f2e90
Revises: e6216f781d43
Create Date: 2026-11-12 14:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "c41d8a6f2e90"
down_revision: str | Sequence[str] | None = "e6216f781d43"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "site_stats",
        sa.Column("label", sa.String(length=255), nullable=False),
        sa.Column("value", sa.String(length=50), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("source_note", sa.Text(), nullable=True),
        sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("order", sa.Integer(), nullable=False),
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
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("pending_changes", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("lock_version", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_site_stats_deleted_at"), "site_stats", ["deleted_at"], unique=False)
    op.create_index(op.f("ix_site_stats_id"), "site_stats", ["id"], unique=False)
    op.create_index(op.f("ix_site_stats_status"), "site_stats", ["status"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_site_stats_status"), table_name="site_stats")
    op.drop_index(op.f("ix_site_stats_id"), table_name="site_stats")
    op.drop_index(op.f("ix_site_stats_deleted_at"), table_name="site_stats")
    op.drop_table("site_stats")
