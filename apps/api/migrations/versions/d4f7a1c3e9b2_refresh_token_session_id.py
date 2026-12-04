"""refresh token session id

Every login gets a session id, shared by its chain of refresh tokens and written into its
access tokens, so logging out can end that login's access tokens at once.

Revision ID: d4f7a1c3e9b2
Revises: c9e2a4b7d1f8
Create Date: 2026-12-04 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "d4f7a1c3e9b2"
down_revision: str | Sequence[str] | None = "c9e2a4b7d1f8"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Empty for logins made before this change: their access tokens carry no session id
    op.add_column(
        "refresh_tokens", sa.Column("session_id", postgresql.UUID(as_uuid=True), nullable=True)
    )
    op.create_index("ix_refresh_tokens_session_id", "refresh_tokens", ["session_id"])


def downgrade() -> None:
    op.drop_index("ix_refresh_tokens_session_id", table_name="refresh_tokens")
    op.drop_column("refresh_tokens", "session_id")
