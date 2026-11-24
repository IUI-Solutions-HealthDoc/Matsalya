"""add review consent version

Each review stores which consent wording the patient agreed to (CONSENT_WORDING in
app/schemas/review.py). Reviews saved before this get version 1, the only wording so far.

Revision ID: f3a9d2c7b1e4
Revises: e5b2f8a1c3d7
Create Date: 2026-11-23 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "f3a9d2c7b1e4"
down_revision: str | Sequence[str] | None = "e5b2f8a1c3d7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # The default fills in the existing rows; new rows always get the version from the API
    op.add_column(
        "reviews",
        sa.Column("consent_version", sa.SmallInteger(), server_default="1", nullable=False),
    )
    op.alter_column("reviews", "consent_version", server_default=None)


def downgrade() -> None:
    op.drop_column("reviews", "consent_version")
