from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.site_stat import SiteStat
from app.schemas.common import DataEnvelope
from app.schemas.site_stat import SiteStatItem

router = APIRouter()


@router.get(
    "",
    response_model=DataEnvelope[list[SiteStatItem]],
    summary="List published site stats (Public)",
    description="Verified numbers for the homepage, in display order. Never returns drafts.",
)
async def list_stats(db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = (
        select(SiteStat)
        .where(SiteStat.status == "published", SiteStat.deleted_at.is_(None))
        .order_by(SiteStat.order, SiteStat.label)
    )
    stats = (await db.execute(stmt)).scalars().all()
    return {"data": [SiteStatItem.model_validate(s) for s in stats]}
