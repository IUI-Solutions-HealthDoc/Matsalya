import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.models.base import utc_now
from app.models.site_stat import SiteStat
from app.schemas.common import DataEnvelope
from app.schemas.site_stat import (
    SiteStatAdmin,
    SiteStatCreate,
    SiteStatItem,
    SiteStatReorder,
    SiteStatUpdate,
)
from app.services import revalidation

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]
ADMIN = [
    Depends(require_permission(permissions.CONTENT))
]  # every admin route; the public GET "" stays open
LIVE = SiteStat.deleted_at.is_(None)


async def _get_live_stat(db: AsyncSession, stat_id: uuid.UUID) -> SiteStat:
    stat = await db.scalar(select(SiteStat).where(SiteStat.id == stat_id, LIVE))
    if stat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stat not found")
    return stat


async def _save(db: AsyncSession) -> None:
    """Commits; the only unique rule is the key, so a clash means the key is taken."""
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That key is already used by another stat",
        ) from None


def _refresh_if_public(background_tasks: BackgroundTasks, is_public: bool) -> None:
    """After commit: refresh the homepage stats, unless only drafts changed."""
    if is_public:
        revalidation.schedule(background_tasks, revalidation.stat_tags())


@router.get(
    "",
    response_model=DataEnvelope[list[SiteStatItem]],
    summary="List published site stats (Public)",
    description="Verified numbers for the homepage, in display order. Never returns drafts.",
)
async def list_stats(db: DB):
    stmt = (
        select(SiteStat)
        .where(SiteStat.status == "published", LIVE)
        .order_by(SiteStat.order, SiteStat.label)
    )
    stats = (await db.execute(stmt)).scalars().all()
    return {"data": [SiteStatItem.model_validate(s) for s in stats]}


# Must stay above GET "/{stat_id}" if one is added, or "all" would be read as an id
@router.get(
    "/all",
    dependencies=ADMIN,
    response_model=DataEnvelope[list[SiteStatAdmin]],
    summary="List all site stats, drafts included (Admin)",
)
async def list_all_stats(db: DB):
    stmt = select(SiteStat).where(LIVE).order_by(SiteStat.order, SiteStat.label)
    stats = (await db.execute(stmt)).scalars().all()
    return {"data": [SiteStatAdmin.model_validate(s) for s in stats]}


@router.post(
    "",
    dependencies=ADMIN,
    response_model=DataEnvelope[SiteStatAdmin],
    status_code=status.HTTP_201_CREATED,
    summary="Create a site stat as a draft, last in order (Admin)",
)
async def create_stat(body: SiteStatCreate, db: DB):
    end = await db.scalar(select(func.coalesce(func.max(SiteStat.order) + 1, 0)).where(LIVE))
    stat = SiteStat(**body.model_dump(), order=end, status="draft", lock_version=1)
    db.add(stat)
    await _save(db)
    await db.refresh(stat)
    return {"data": SiteStatAdmin.model_validate(stat)}


@router.post(
    "/reorder",
    dependencies=ADMIN,
    response_model=DataEnvelope[list[SiteStatAdmin]],
    summary="Reorder all site stats (Admin)",
    description="Send every live stat in the new order. Their order becomes 0, 1, 2, ...",
)
async def reorder_stats(body: SiteStatReorder, db: DB, background_tasks: BackgroundTasks):
    stats = (await db.execute(select(SiteStat).where(LIVE))).scalars().all()
    by_id = {s.id: s for s in stats}
    if set(body.ids) != set(by_id):  # a missing stat would end up sharing a position
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Send every stat, in the new order",
        )
    ordered = [by_id[stat_id] for stat_id in body.ids]
    for position, stat in enumerate(ordered):
        stat.order = position
    await db.commit()
    _refresh_if_public(background_tasks, any(s.status == "published" for s in ordered))
    return {"data": [SiteStatAdmin.model_validate(s) for s in ordered]}


@router.patch(
    "/{stat_id}",
    dependencies=ADMIN,
    response_model=DataEnvelope[SiteStatAdmin],
    summary="Edit a site stat; changes go live directly (Admin)",
    description="Returns 409 if lock_version is out of date.",
)
async def update_stat(
    stat_id: uuid.UUID, body: SiteStatUpdate, db: DB, background_tasks: BackgroundTasks
):
    stat = await _get_live_stat(db, stat_id)
    if body.lock_version != stat.lock_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Someone else changed this stat. Reload to see the latest version.",
        )
    changes = body.model_dump(exclude_unset=True, exclude={"lock_version"})
    if changes.get("value", stat.value) != stat.value:
        stat.last_verified_at = utc_now()  # a new number counts as freshly checked
    for field, value in changes.items():
        setattr(stat, field, value)
    stat.lock_version += 1
    await _save(db)
    await db.refresh(stat)
    _refresh_if_public(background_tasks, stat.status == "published")
    return {"data": SiteStatAdmin.model_validate(stat)}


@router.post(
    "/{stat_id}/publish",
    dependencies=ADMIN,
    response_model=DataEnvelope[SiteStatAdmin],
    summary="Publish a site stat (Admin)",
)
async def publish_stat(stat_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    stat = await _get_live_stat(db, stat_id)
    stat.status = "published"
    stat.published_at = stat.last_verified_at = utc_now()
    stat.lock_version += 1
    await _save(db)
    await db.refresh(stat)
    _refresh_if_public(background_tasks, True)
    return {"data": SiteStatAdmin.model_validate(stat)}


@router.delete(
    "/{stat_id}",
    dependencies=ADMIN,
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete a site stat (Admin)",
)
async def delete_stat(stat_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    stat = await _get_live_stat(db, stat_id)
    stat.deleted_at = utc_now()
    await db.commit()
    _refresh_if_public(background_tasks, stat.status == "published")
