import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.responses import RedirectResponse
from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.models.treatment import Treatment
from app.schemas.common import DataEnvelope
from app.schemas.treatment import (
    TreatmentAdmin,
    TreatmentAdminListItem,
    TreatmentCreate,
    TreatmentDetail,
    TreatmentListItem,
    TreatmentPublish,
    TreatmentReorder,
    TreatmentUpdate,
)
from app.services import publishing, revalidation
from app.services import treatments as treatment_service

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]
ADMIN = [
    Depends(require_permission(permissions.CONTENT))
]  # every admin route; the public list and detail stay open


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


@router.post(
    "/reorder",
    response_model=DataEnvelope[list[TreatmentAdminListItem]],
    dependencies=ADMIN,
    summary="Reorder all treatments for the hub (Admin)",
    description="Send every live treatment in the new order. Their order becomes 0, 1, 2, ...",
)
async def reorder_treatments(body: TreatmentReorder, db: DB, background_tasks: BackgroundTasks):
    treatments = (await db.execute(select(Treatment).where(treatment_service.LIVE))).scalars().all()
    by_id = {t.id: t for t in treatments}
    if set(body.ids) != set(by_id):  # a missing treatment would end up sharing a position
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Send every treatment, in the new order",
        )
    ordered = [by_id[treatment_id] for treatment_id in body.ids]
    for position, treatment in enumerate(ordered):
        treatment.order = position
    await db.commit()
    if any(t.status == "published" for t in ordered):
        revalidation.schedule(background_tasks, ["treatments", "home"])  # the hub and homepage
    return {"data": [treatment_service.to_list_item(t) for t in ordered]}


@router.post(
    "/{treatment_id}/publish",
    response_model=DataEnvelope[TreatmentAdmin],
    dependencies=ADMIN,
    summary="Publish a treatment and any unpublished edits (Admin)",
    description="Refused (422) until the title, short description, overview and at least one "
    "process step are filled in. A changed address keeps the old link working as a redirect.",
)
async def publish_treatment(
    treatment_id: uuid.UUID, body: TreatmentPublish, db: DB, background_tasks: BackgroundTasks
):
    treatment = await treatment_service.get_treatment(db, treatment_id)
    old_slug = await treatment_service.publish_treatment(db, treatment, body.lock_version)
    revalidation.schedule(background_tasks, revalidation.treatment_tags(treatment.slug, old_slug))
    return {"data": await treatment_service.to_admin(db, treatment)}


@router.delete(
    "/{treatment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=ADMIN,
    summary="Soft-delete a treatment (Admin)",
)
async def delete_treatment(treatment_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    treatment = await treatment_service.get_treatment(db, treatment_id)
    if await treatment_service.delete_treatment(db, treatment):
        revalidation.schedule(background_tasks, revalidation.treatment_tags(treatment.slug))


@router.get(
    "/{slug}",
    response_model=DataEnvelope[TreatmentDetail],
    summary="Get a published treatment (Public)",
    description="One live treatment for its /treatments/[slug] page. An old address redirects "
    "(308) to the current one, a removed treatment returns 410, and a draft or unknown slug 404.",
)
async def get_treatment(slug: str, db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = _published_treatments().where(Treatment.slug == slug)
    treatment = (await db.execute(stmt)).scalar_one_or_none()
    if treatment is not None:  # a live treatment always wins over an old redirect
        return {"data": TreatmentDetail.model_validate(treatment)}

    if new_slug := await publishing.get_slug_redirect(db, "treatment", slug):
        return RedirectResponse(
            f"/api/v1/treatments/{new_slug}", status.HTTP_308_PERMANENT_REDIRECT
        )
    # Only treatments that were on the website count as removed; a deleted draft never was
    removed = select(Treatment.id).where(
        Treatment.slug == slug, Treatment.status == "published", Treatment.deleted_at.is_not(None)
    )
    if await db.scalar(removed.limit(1)) is not None:
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This treatment was removed")
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Treatment not found")
