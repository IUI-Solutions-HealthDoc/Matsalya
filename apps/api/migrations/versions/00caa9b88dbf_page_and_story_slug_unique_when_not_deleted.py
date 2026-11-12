"""page_and_story_slug_unique_when_not_deleted

Revision ID: 00caa9b88dbf
Revises: ed41653a70d0
Create Date: 2026-11-12 10:31:00.587885

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "00caa9b88dbf"
down_revision: str | Sequence[str] | None = "ed41653a70d0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Fails if two live rows already share a slug; remove the duplicate first.
    op.create_index(
        "uq_pages_slug_active",
        "pages",
        ["slug"],
        unique=True,
        postgresql_where=sa.text("deleted_at IS NULL"),
        if_not_exists=True,
    )
    op.create_index(
        "uq_success_stories_slug_active",
        "success_stories",
        ["slug"],
        unique=True,
        postgresql_where=sa.text("deleted_at IS NULL"),
        if_not_exists=True,
    )


def downgrade() -> None:
    op.drop_index(
        "uq_success_stories_slug_active",
        table_name="success_stories",
        postgresql_where=sa.text("deleted_at IS NULL"),
    )
    op.drop_index(
        "uq_pages_slug_active",
        table_name="pages",
        postgresql_where=sa.text("deleted_at IS NULL"),
    )
