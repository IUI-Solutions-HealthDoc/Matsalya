from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.page import Page
from app.models.page_version import PageVersion

PRIVACY_POLICY_SLUG = "privacy-policy"


async def get_current_policy_version(db: AsyncSession) -> int | None:
    """
    Version of the live privacy policy, or None if it isn't published.

    Only counts a version that has a PageVersion snapshot, so every recorded
    consent points at the exact text the visitor agreed to (ARCHITECTURE.md §10).
    """
    stmt = (
        select(PageVersion.version)
        .join(Page, PageVersion.page_id == Page.id)
        .where(
            Page.slug == PRIVACY_POLICY_SLUG,
            Page.status == "published",
            Page.deleted_at.is_(None),
            PageVersion.version == Page.version,
        )
    )
    return (await db.execute(stmt)).scalars().first()
