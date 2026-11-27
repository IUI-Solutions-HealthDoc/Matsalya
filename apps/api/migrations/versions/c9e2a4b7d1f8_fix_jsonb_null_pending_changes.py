"""fix jsonb null pending_changes

Revision ID: c9e2a4b7d1f8
Revises: b6d1f4a8c2e7
Create Date: 2026-11-27 17:50:00.000000

"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c9e2a4b7d1f8"
down_revision: str | Sequence[str] | None = "b6d1f4a8c2e7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = ("treatments", "blog_posts", "success_stories", "pages", "site_stats")


def upgrade() -> None:
    for table in TABLES:
        op.execute(
            f"UPDATE {table} SET pending_changes = NULL WHERE pending_changes = 'null'::jsonb"
        )


def downgrade() -> None:
    pass
