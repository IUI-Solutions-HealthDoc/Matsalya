import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.faq import FAQ
from app.models.treatment import Treatment
from app.schemas.common import DataEnvelope, PaginatedDataEnvelope, PaginationMeta
from app.schemas.faq import FAQAdmin, FAQCreate, FAQItem, FAQReorder, FAQUpdate
from app.services import revalidation

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]


async def _get_live_faq(db: AsyncSession, faq_id: uuid.UUID) -> FAQ:
    faq = await db.scalar(select(FAQ).where(FAQ.id == faq_id, FAQ.deleted_at.is_(None)))
    if faq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FAQ not found")
    return faq


async def _check_treatment(db: AsyncSession, treatment_id: uuid.UUID | None) -> None:
    if treatment_id is None:
        return
    found = await db.scalar(
        select(Treatment.id).where(Treatment.id == treatment_id, Treatment.deleted_at.is_(None))
    )
    if found is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="treatment_id does not match an existing treatment",
        )


async def _refresh_public_faqs(
    db: AsyncSession, background_tasks: BackgroundTasks, *treatment_ids: uuid.UUID | None
) -> None:
    """After commit: refresh /faqs and the pages of these treatments (old and new links)."""
    ids = {i for i in treatment_ids if i}
    slugs = []
    if ids:
        slugs = (await db.scalars(select(Treatment.slug).where(Treatment.id.in_(ids)))).all()
    revalidation.schedule(background_tasks, revalidation.faq_tags(slugs))


@router.get(
    "",
    response_model=DataEnvelope[list[FAQItem]],
    summary="List published FAQs (Public)",
    description="Global FAQs for /faqs, or one treatment's FAQs with ?treatment=<slug>. "
    "Never returns drafts.",
)
async def list_faqs(
    db: DB,
    treatment: Annotated[str | None, Query(description="Treatment slug")] = None,
):
    stmt = select(FAQ).where(FAQ.status == "published", FAQ.deleted_at.is_(None))
    if treatment:
        # Only FAQs of a live treatment: a draft or deleted treatment shows none
        stmt = stmt.join(Treatment, FAQ.treatment_id == Treatment.id).where(
            Treatment.slug == treatment,
            Treatment.status == "published",
            Treatment.deleted_at.is_(None),
        )
    else:
        stmt = stmt.where(FAQ.treatment_id.is_(None))
    faqs = (await db.execute(stmt.order_by(FAQ.category, FAQ.order))).scalars().all()
    return {"data": [FAQItem.model_validate(f) for f in faqs]}


# Must stay above any future GET "/{faq_id}" route, or "all" would be read as an id
@router.get(
    "/all",
    response_model=PaginatedDataEnvelope[FAQAdmin],
    summary="List all FAQs, drafts included (Admin)",
)
async def list_all_faqs(
    db: DB,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 50,
):
    stmt = select(FAQ).where(FAQ.deleted_at.is_(None))
    total = (await db.execute(select(func.count()).select_from(stmt.subquery()))).scalar_one()
    page_stmt = stmt.order_by(FAQ.category, FAQ.order).offset((page - 1) * page_size)
    faqs = (await db.execute(page_stmt.limit(page_size))).scalars().all()
    return PaginatedDataEnvelope(
        data=[FAQAdmin.model_validate(f) for f in faqs],
        meta=PaginationMeta(page=page, page_size=page_size, total=total),
    )


@router.post(
    "",
    response_model=DataEnvelope[FAQAdmin],
    status_code=status.HTTP_201_CREATED,
    summary="Create FAQ as a draft (Admin)",
)
async def create_faq(faq_in: FAQCreate, db: DB):
    await _check_treatment(db, faq_in.treatment_id)
    faq = FAQ(**faq_in.model_dump(), status="draft")
    db.add(faq)
    await db.commit()
    await db.refresh(faq)
    # No cache refresh: a new FAQ is a draft, so no public page shows it yet
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


# Must stay above any future POST "/{faq_id}" route, or "reorder" would be read as an id
@router.post(
    "/reorder",
    response_model=DataEnvelope[list[FAQAdmin]],
    summary="Reorder one group of FAQs (Admin)",
    description='Send every FAQ of one group (same category and "Shown on") in the new order. '
    "Their order becomes 0, 1, 2, ...",
)
async def reorder_faqs(body: FAQReorder, db: DB, background_tasks: BackgroundTasks):
    found = await db.execute(select(FAQ).where(FAQ.id.in_(body.ids), FAQ.deleted_at.is_(None)))
    by_id = {faq.id: faq for faq in found.scalars().all()}
    if len(by_id) != len(body.ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FAQ not found")

    groups = {(faq.category, faq.treatment_id) for faq in by_id.values()}
    if len(groups) != 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail='All FAQs must have the same category and "Shown on"',
        )
    category, treatment_id = groups.pop()
    same_shown_on = (
        FAQ.treatment_id.is_(None) if treatment_id is None else FAQ.treatment_id == treatment_id
    )
    group_size = await db.scalar(
        select(func.count())
        .select_from(FAQ)
        .where(FAQ.category == category, same_shown_on, FAQ.deleted_at.is_(None))
    )
    if group_size != len(body.ids):  # a missing FAQ would end up sharing a position
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Send every FAQ in the group, in the new order",
        )

    ordered = [by_id[faq_id] for faq_id in body.ids]
    for position, faq in enumerate(ordered):
        faq.order = position
    await db.commit()
    if any(faq.status == "published" for faq in ordered):
        await _refresh_public_faqs(db, background_tasks, treatment_id)
    return DataEnvelope(data=[FAQAdmin.model_validate(faq) for faq in ordered])


@router.patch(
    "/{faq_id}",
    response_model=DataEnvelope[FAQAdmin],
    summary="Edit FAQ; changes go live directly (Admin)",
)
async def update_faq(
    faq_id: uuid.UUID, faq_in: FAQUpdate, db: DB, background_tasks: BackgroundTasks
):
    faq = await _get_live_faq(db, faq_id)
    old_treatment_id = faq.treatment_id
    changes = faq_in.model_dump(exclude_unset=True)
    if "treatment_id" in changes:
        await _check_treatment(db, changes["treatment_id"])
    for field, value in changes.items():
        setattr(faq, field, value)
    await db.commit()
    await db.refresh(faq)
    if faq.status == "published":  # a draft isn't on any public page
        await _refresh_public_faqs(db, background_tasks, old_treatment_id, faq.treatment_id)
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


@router.post(
    "/{faq_id}/publish",
    response_model=DataEnvelope[FAQAdmin],
    summary="Publish FAQ (Admin)",
)
async def publish_faq(faq_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    faq = await _get_live_faq(db, faq_id)
    faq.status = "published"
    await db.commit()
    await db.refresh(faq)
    await _refresh_public_faqs(db, background_tasks, faq.treatment_id)
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


@router.delete(
    "/{faq_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete FAQ (Admin)",
)
async def delete_faq(faq_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    faq = await _get_live_faq(db, faq_id)
    faq.deleted_at = datetime.now(UTC)
    await db.commit()
    if faq.status == "published":  # a deleted draft was never on a public page
        await _refresh_public_faqs(db, background_tasks, faq.treatment_id)
