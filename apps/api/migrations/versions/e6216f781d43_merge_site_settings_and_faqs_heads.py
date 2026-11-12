"""merge site settings and faqs heads

Revision ID: e6216f781d43
Revises: b7e3f1a92c4d, f6e1633fc2d1
Create Date: 2026-11-12 13:34:37.509628

"""

from collections.abc import Sequence

# revision identifiers, used by Alembic.
revision: str = "e6216f781d43"
down_revision: str | Sequence[str] | None = ("b7e3f1a92c4d", "f6e1633fc2d1")
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
