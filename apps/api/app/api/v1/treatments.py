from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.treatment import Treatment
from app.schemas.common import DataEnvelope
from app.schemas.treatment import TreatmentDetail, TreatmentListItem

router = APIRouter()


def _published_treatments() -> Select[tuple[Treatment]]:
    """Live treatments only, with the image preloaded (lazy="raise" forbids loading it later)."""
    return (
        select(Treatment)
        .where(Treatment.status == "published", Treatment.deleted_at.is_(None))
        .options(selectinload(Treatment.featured_media))
    )


@router.get(
    "",
    response_model=DataEnvelope[list[TreatmentListItem]],
    summary="List published treatments (Public)",
    description="All live treatments for the /treatments hub and homepage cards, in display order.",
)
async def list_treatments(db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = _published_treatments().order_by(Treatment.order, Treatment.title)
    result = await db.execute(stmt)
    treatments = result.scalars().all()
    return {"data": [TreatmentListItem.model_validate(t) for t in treatments]}


@router.get(
    "/{slug}",
    response_model=DataEnvelope[TreatmentDetail],
    summary="Get a published treatment (Public)",
    description="One live treatment for its /treatments/[slug] page. Drafts and deleted "
    "treatments return 404, the same as a slug that never existed.",
)
async def get_treatment(slug: str, db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = _published_treatments().where(Treatment.slug == slug)
    treatment = (await db.execute(stmt)).scalar_one_or_none()
    if treatment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Treatment not found")
    return {"data": TreatmentDetail.model_validate(treatment)}
