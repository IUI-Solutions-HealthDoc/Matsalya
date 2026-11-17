"""site_stats.key, plus the old homepage numbers as draft stats

Revision ID: 9b3e5d2a7c41
Revises: 4f2a9c7d1e63
Create Date: 2026-11-17 10:00:00.000000

"""

import uuid
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "9b3e5d2a7c41"
down_revision: str | Sequence[str] | None = "4f2a9c7d1e63"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# The numbers the homepage used to hard-code. Unconfirmed, so drafts until the hospital checks them.
PLACEHOLDER_NOTE = "Placeholder from the old homepage. Confirm with the hospital before publishing."
PLACEHOLDERS = [
    ("families-supported", "Families Supported", "1,800+"),
    (None, "Cleanroom Lab Class", "10,000"),
    (None, "Ethical Guidance", "100%"),
    ("patient-rating", "Patient Trust Rating", "4.9/5"),
]
COLUMNS = ("id", "key", "label", "value", "source_note", "order", "status", "lock_version")
site_stats = sa.table("site_stats", *(sa.column(c) for c in COLUMNS))


def upgrade() -> None:
    op.add_column("site_stats", sa.Column("key", sa.String(length=50), nullable=True))
    op.create_index(
        "uq_site_stats_key_active",
        "site_stats",
        ["key"],
        unique=True,
        postgresql_where=sa.text("deleted_at IS NULL AND key IS NOT NULL"),
    )
    # Only into an empty table, so real stats are never duplicated
    if op.get_bind().scalar(sa.text("SELECT count(*) FROM site_stats")) == 0:
        op.bulk_insert(
            site_stats,
            [
                {
                    "id": uuid.uuid4(),
                    "key": key,
                    "label": label,
                    "value": value,
                    "source_note": PLACEHOLDER_NOTE,
                    "order": i,
                    "status": "draft",
                    "lock_version": 1,
                }
                for i, (key, label, value) in enumerate(PLACEHOLDERS)
            ],
        )


def downgrade() -> None:
    op.execute(site_stats.delete().where(site_stats.c.source_note == PLACEHOLDER_NOTE))
    op.drop_index(
        "uq_site_stats_key_active",
        table_name="site_stats",
        postgresql_where=sa.text("deleted_at IS NULL AND key IS NOT NULL"),
    )
    op.drop_column("site_stats", "key")
