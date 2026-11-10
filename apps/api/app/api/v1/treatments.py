from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.treatment import Treatment
from app.schemas.common import DataEnvelope
from app.schemas.treatment import TreatmentListItem

router = APIRouter()


@router.get(
    "",
    response_model=DataEnvelope[list[TreatmentListItem]],
    summary="List published treatments (Public)",
    description="All live treatments for the /treatments hub and homepage cards, in display order.",
)
async def list_treatments(db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = (
        select(Treatment)
        .where(Treatment.status == "published", Treatment.deleted_at.is_(None))
        .options(selectinload(Treatment.featured_media))
        .order_by(Treatment.order, Treatment.title)
    )
    result = await db.execute(stmt)
    treatments = result.scalars().all()
    return {"data": [TreatmentListItem.model_validate(t) for t in treatments]}
