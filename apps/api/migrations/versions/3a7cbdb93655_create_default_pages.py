"""create default pages

Admins can edit and publish pages but not create them, so a fresh database had no About,
Facility, Second Opinion, Privacy Policy or Terms page and the website showed 404 for them until
the sample-data seed ran. Creates any of them a database is missing, published, with the text in
app/default_pages.py (no photos). Pages that already exist, including edited ones, are left alone.

Revision ID: 3a7cbdb93655
Revises: e8b3c5d2a6f1
Create Date: 2026-12-10 12:00:00.000000

"""

import uuid
from collections.abc import Sequence
from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.default_pages import DEFAULT_PAGES, FIRST_PRIVACY_VERSION

# revision identifiers, used by Alembic.
revision: str = "3a7cbdb93655"
down_revision: str | Sequence[str] | None = "e8b3c5d2a6f1"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# The tables as they are at this revision (not the models, which may change later)
pages = sa.table(
    "pages",
    sa.column("id", UUID(as_uuid=True)),
    sa.column("slug", sa.String),
    sa.column("title", sa.String),
    sa.column("body", JSONB),
    sa.column("version", sa.Integer),
    sa.column("is_medical", sa.Boolean),
    sa.column("is_legal", sa.Boolean),
    sa.column("meta_title", sa.String),
    sa.column("meta_description", sa.String),
    sa.column("status", sa.String),
    sa.column("published_at", sa.DateTime(timezone=True)),
    sa.column("lock_version", sa.Integer),
    sa.column("created_at", sa.DateTime(timezone=True)),
    sa.column("updated_at", sa.DateTime(timezone=True)),
    sa.column("deleted_at", sa.DateTime(timezone=True)),
)
page_versions = sa.table(
    "page_versions",
    sa.column("id", UUID(as_uuid=True)),
    sa.column("page_id", UUID(as_uuid=True)),
    sa.column("version", sa.Integer),
    sa.column("title", sa.String),
    sa.column("body", JSONB),
    sa.column("created_at", sa.DateTime(timezone=True)),
)


def create_default_pages(conn: sa.Connection) -> list[str]:
    """Adds each default page whose slug no live page has; returns the slugs added. The Privacy
    Policy also gets its first version, which the forms' consents point to."""
    live = select_live_slugs(conn)
    now = datetime.now(UTC)
    added = []
    for spec in DEFAULT_PAGES:
        if spec["slug"] in live:
            continue
        page_id = uuid.uuid4()
        conn.execute(
            pages.insert().values(
                id=page_id,
                slug=spec["slug"],
                title=spec["title"],
                body=spec["body"],
                version=1,
                is_medical=spec.get("is_medical", False),
                is_legal=spec.get("is_legal", False),
                meta_title=spec["meta_title"],
                meta_description=spec["meta_description"],
                status="published",
                published_at=now,
                lock_version=1,
                created_at=now,
                updated_at=now,
            )
        )
        if spec["slug"] == "privacy-policy":
            conn.execute(
                page_versions.insert().values(
                    id=uuid.uuid4(),
                    page_id=page_id,
                    version=FIRST_PRIVACY_VERSION,
                    title=spec["title"],
                    body=spec["body"],
                    created_at=now,
                )
            )
        added.append(spec["slug"])
    return added


def select_live_slugs(conn: sa.Connection) -> set[str]:
    """Slugs of pages that aren't soft-deleted (a deleted page's slug can be reused)."""
    query = sa.select(pages.c.slug).where(pages.c.deleted_at.is_(None))
    return set(conn.execute(query).scalars())


def upgrade() -> None:
    create_default_pages(op.get_bind())


def downgrade() -> None:
    # Nothing is removed: by now the pages may hold an admin's edits
    pass
