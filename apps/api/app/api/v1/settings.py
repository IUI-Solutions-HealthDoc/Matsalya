import re
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.models.base import utc_now
from app.models.site_settings import DEFAULT_SETTINGS_ID, SiteSettings
from app.schemas.common import DataEnvelope
from app.schemas.site_settings import SiteSettingsRead, SiteSettingsUpdate
from app.services import revalidation
from app.services.media import check_image

router = APIRouter()

ADMIN = [Depends(require_permission(permissions.SETTINGS))]

GOOGLE_MAP_EMBED = re.compile(r"https://www\.google\.com/maps/embed\?[^\s\"'<>]{1,2000}")
MAP_HELP = (
    "Paste the map from Google Maps (Share, then Embed a map). "
    "Its link starts with https://www.google.com/maps/embed?"
)


def _map_link(pasted: str | None) -> str | None:
    """The Contact page map. Only a Google Maps embed link is kept, so no other site can be shown
    inside ours. Google's "Embed a map" gives a whole <iframe> code: its link is taken from it."""
    if not pasted or not pasted.strip():
        return None
    found = re.search(r'src="([^"]*)"', pasted)
    link = (found.group(1) if found else pasted).strip().replace("&amp;", "&")
    if not GOOGLE_MAP_EMBED.fullmatch(link):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=MAP_HELP)
    return link


async def get_or_create_settings(db: AsyncSession) -> SiteSettings:
    """
    Ensure the singleton SiteSettings record exists.
    If absent, auto-seed with default operational configuration.
    """
    stmt = (
        select(SiteSettings)
        .options(
            selectinload(SiteSettings.logo_media),
            selectinload(SiteSettings.favicon_media),
        )
        .limit(1)
    )
    result = await db.execute(stmt)
    settings = result.scalar_one_or_none()

    if not settings:
        settings = SiteSettings(id=DEFAULT_SETTINGS_ID)
        db.add(settings)
        await db.commit()
        await db.refresh(settings)

        # Re-fetch to guarantee eagerly loaded relationships
        result = await db.execute(stmt)
        settings = result.scalar_one()

    return settings


@router.get(
    "",
    response_model=DataEnvelope[SiteSettingsRead],
    summary="Get site settings",
    description="Retrieve public clinic contact, legal ART Act compliance, OPD timings, branding, and metadata.",
)
async def get_site_settings(
    db: Annotated[AsyncSession, Depends(get_db)],
):
    settings = await get_or_create_settings(db)
    return DataEnvelope(data=settings)


@router.put(
    "",
    response_model=DataEnvelope[SiteSettingsRead],
    dependencies=ADMIN,
    summary="Update site settings (Admin)",
    description="Update clinic details, ART Act registration number, contact info, OPD timings, branding, and metadata.",
)
@router.patch(
    "",
    response_model=DataEnvelope[SiteSettingsRead],
    dependencies=ADMIN,
    summary="Update site settings (Admin)",
    description="Update clinic details, ART Act registration number, contact info, OPD timings, branding, and metadata.",
)
async def update_site_settings(
    settings_in: SiteSettingsUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    background_tasks: BackgroundTasks,
):
    settings = await get_or_create_settings(db)
    update_data = settings_in.model_dump(exclude_unset=True)

    for field in ("logo_media_id", "favicon_media_id"):
        await check_image(db, update_data.get(field))
    if "map_embed_url" in update_data:
        update_data["map_embed_url"] = _map_link(update_data["map_embed_url"])

    for field, val in update_data.items():
        setattr(settings, field, val)

    settings.updated_at = utc_now()
    await db.commit()
    await db.refresh(settings)

    revalidation.schedule(background_tasks, revalidation.settings_tags())

    # Re-fetch with relationships loaded
    stmt = (
        select(SiteSettings)
        .options(
            selectinload(SiteSettings.logo_media),
            selectinload(SiteSettings.favicon_media),
        )
        .where(SiteSettings.id == settings.id)
    )
    result = await db.execute(stmt)
    updated_settings = result.scalar_one()

    return DataEnvelope(data=updated_settings)
