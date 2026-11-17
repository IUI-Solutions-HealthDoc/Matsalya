import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.auth import require_admin
from app.core.database import get_db
from app.models.treatment import Treatment
from app.schemas.common import DataEnvelope
from app.schemas.treatment import (
    TreatmentAdmin,
    TreatmentAdminListItem,
    TreatmentCreate,
    TreatmentDetail,
    TreatmentListItem,
    TreatmentUpdate,
)
from app.services import treatments as treatment_service

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]
ADMIN = [Depends(require_admin)]  # every admin route; the public list and detail stay open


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


# The /admin routes must stay above GET "/{slug}", or "admin" would be read as a slug
@router.get(
    "/admin",
    response_model=DataEnvelope[list[TreatmentAdminListItem]],
    dependencies=ADMIN,
    summary="List all treatments, drafts included (Admin)",
)
async def list_admin_treatments(db: DB):
    stmt = (
        select(Treatment).where(treatment_service.LIVE).order_by(Treatment.order, Treatment.title)
    )
    treatments = (await db.execute(stmt)).scalars().all()
    return {"data": [treatment_service.to_list_item(t) for t in treatments]}


@router.get(
    "/admin/{treatment_id}",
    response_model=DataEnvelope[TreatmentAdmin],
    dependencies=ADMIN,
    summary="Get one treatment for the editor (Admin)",
)
async def get_admin_treatment(treatment_id: uuid.UUID, db: DB):
    treatment = await treatment_service.get_treatment(db, treatment_id)
    return {"data": await treatment_service.to_admin(db, treatment)}


@router.post(
    "",
    response_model=DataEnvelope[TreatmentAdmin],
    status_code=status.HTTP_201_CREATED,
    dependencies=ADMIN,
    summary="Create a treatment as a draft (Admin)",
)
async def create_treatment(treatment_in: TreatmentCreate, db: DB):
    treatment = await treatment_service.create_treatment(db, treatment_in)
    # No cache refresh: a new treatment is a draft, so no public page shows it yet
    return {"data": await treatment_service.to_admin(db, treatment)}


@router.patch(
    "/{treatment_id}",
    response_model=DataEnvelope[TreatmentAdmin],
    dependencies=ADMIN,
    summary="Save edits to a treatment (Admin)",
    description="Edits to a live treatment are kept as a draft until it is published, so no "
    "public page changes. Returns 409 if lock_version is out of date.",
)
async def update_treatment(treatment_id: uuid.UUID, treatment_in: TreatmentUpdate, db: DB):
    treatment = await treatment_service.get_treatment(db, treatment_id)
    await treatment_service.update_treatment(db, treatment, treatment_in)
    return {"data": await treatment_service.to_admin(db, treatment)}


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
