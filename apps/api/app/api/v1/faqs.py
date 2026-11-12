import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.faq import FAQ
from app.models.treatment import Treatment
from app.schemas.common import DataEnvelope, PaginatedDataEnvelope, PaginationMeta
from app.schemas.faq import FAQAdmin, FAQCreate, FAQItem, FAQUpdate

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
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


@router.patch(
    "/{faq_id}",
    response_model=DataEnvelope[FAQAdmin],
    summary="Edit FAQ; changes go live directly (Admin)",
)
async def update_faq(faq_id: uuid.UUID, faq_in: FAQUpdate, db: DB):
    faq = await _get_live_faq(db, faq_id)
    changes = faq_in.model_dump(exclude_unset=True)
    if "treatment_id" in changes:
        await _check_treatment(db, changes["treatment_id"])
    for field, value in changes.items():
        setattr(faq, field, value)
    await db.commit()
    await db.refresh(faq)
    # TODO(publishing #11): revalidate "faqs" and the linked treatment's page
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


@router.post(
    "/{faq_id}/publish",
    response_model=DataEnvelope[FAQAdmin],
    summary="Publish FAQ (Admin)",
)
async def publish_faq(faq_id: uuid.UUID, db: DB):
    faq = await _get_live_faq(db, faq_id)
    faq.status = "published"
    await db.commit()
    await db.refresh(faq)
    # TODO(publishing #11): revalidate "faqs" and the linked treatment's page
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


@router.delete(
    "/{faq_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete FAQ (Admin)",
)
async def delete_faq(faq_id: uuid.UUID, db: DB):
    faq = await _get_live_faq(db, faq_id)
    faq.deleted_at = datetime.now(UTC)
    await db.commit()
    # TODO(publishing #11): revalidate "faqs" and the linked treatment's page
