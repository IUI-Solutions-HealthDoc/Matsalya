"""add treatment category

Groups treatments on the /treatments hub: For women, For men, Advanced treatments. Empty means the
treatment shows under "Other treatments" until an admin picks a group. The four sample treatments
get the same groups the seed uses.

Revision ID: e5b2f8a1c3d7
Revises: d7a3c9e2f415
Create Date: 2026-11-20 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "e5b2f8a1c3d7"
down_revision: str | Sequence[str] | None = "d7a3c9e2f415"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Same as SEED_TREATMENT_CATEGORIES in app/seed.py (a migration doesn't import app code)
SAMPLE_CATEGORIES = {"iui": "women", "egg-freezing": "women", "icsi": "men", "ivf": "advanced"}


def upgrade() -> None:
    op.add_column("treatments", sa.Column("category", sa.String(length=20), nullable=True))
    op.create_check_constraint(
        "ck_treatments_category",
        "treatments",
        "category IS NULL OR category IN ('women', 'men', 'advanced')",
    )
    treatments = sa.table(
        "treatments", sa.column("slug", sa.String), sa.column("category", sa.String)
    )
    for slug, category in SAMPLE_CATEGORIES.items():
        op.execute(treatments.update().where(treatments.c.slug == slug).values(category=category))


def downgrade() -> None:
    op.drop_constraint("ck_treatments_category", "treatments", type_="check")
    op.drop_column("treatments", "category")
