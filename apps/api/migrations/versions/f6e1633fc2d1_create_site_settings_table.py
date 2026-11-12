"""create_site_settings_table

Revision ID: f6e1633fc2d1
Revises: ed41653a70d0
Create Date: 2026-11-11 17:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "f6e1633fc2d1"
down_revision: str | Sequence[str] | None = "ed41653a70d0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "site_settings",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("hospital_name", sa.String(length=255), nullable=False),
        sa.Column("phone", sa.String(length=50), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("emergency_phone", sa.String(length=50), nullable=True),
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column("map_embed_url", sa.Text(), nullable=True),
        sa.Column("opd_timings", sa.Text(), nullable=False),
        sa.Column("art_registration_no", sa.String(length=100), nullable=False),
        sa.Column("social_links", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("accreditations", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("seo_defaults", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("logo_media_id", sa.UUID(), nullable=True),
        sa.Column("favicon_media_id", sa.UUID(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["logo_media_id"], ["media.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["favicon_media_id"], ["media.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_site_settings_favicon_media_id"),
        "site_settings",
        ["favicon_media_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_site_settings_logo_media_id"),
        "site_settings",
        ["logo_media_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_site_settings_logo_media_id"), table_name="site_settings")
    op.drop_index(op.f("ix_site_settings_favicon_media_id"), table_name="site_settings")
    op.drop_table("site_settings")
