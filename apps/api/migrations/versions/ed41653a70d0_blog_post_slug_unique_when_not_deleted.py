"""blog_post_slug_unique_when_not_deleted

Revision ID: ed41653a70d0
Revises: 34226e1bc6b9, dade33e09129
Create Date: 2026-11-11 16:04:04.016029

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "ed41653a70d0"
down_revision: str | Sequence[str] | None = ("34226e1bc6b9", "dade33e09129")
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_index(op.f("ix_blog_posts_slug"), table_name="blog_posts")
    op.create_index(
        "uq_blog_posts_slug_active",
        "blog_posts",
        ["slug"],
        unique=True,
        postgresql_where=sa.text("deleted_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_index(
        "uq_blog_posts_slug_active",
        table_name="blog_posts",
        postgresql_where=sa.text("deleted_at IS NULL"),
    )
    op.create_index(op.f("ix_blog_posts_slug"), "blog_posts", ["slug"], unique=True)
