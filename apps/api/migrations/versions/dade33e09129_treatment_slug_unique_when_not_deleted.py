"""treatment_slug_unique_when_not_deleted

Revision ID: dade33e09129
Revises: 81127ebb3876
Create Date: 2026-11-09 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "dade33e09129"
down_revision: str | None = "81127ebb3876"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_index(op.f("ix_treatments_slug"), table_name="treatments")
    op.create_index(
        "uq_treatments_slug_active",
        "treatments",
        ["slug"],
        unique=True,
        postgresql_where=sa.text("deleted_at IS NULL"),
    )


def downgrade() -> None:
    # Fails if a live and a deleted treatment share a slug; remove the duplicate first.
    op.drop_index(
        "uq_treatments_slug_active",
        table_name="treatments",
        postgresql_where=sa.text("deleted_at IS NULL"),
    )
    op.create_index(op.f("ix_treatments_slug"), "treatments", ["slug"], unique=True)
