"""add missing id indexes

UUIDPrimaryKeyMixin gives every table an index on id; the reviews and site_settings migrations
left it out, so `alembic check` reported them. Adds them, like every other table has.

Revision ID: e8b3c5d2a6f1
Revises: d4f7a1c3e9b2
Create Date: 2026-12-04 15:00:00.000000

"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e8b3c5d2a6f1"
down_revision: str | Sequence[str] | None = "d4f7a1c3e9b2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = ("reviews", "site_settings")


def upgrade() -> None:
    for table in TABLES:
        op.create_index(f"ix_{table}_id", table, ["id"])


def downgrade() -> None:
    for table in TABLES:
        op.drop_index(f"ix_{table}_id", table_name=table)
