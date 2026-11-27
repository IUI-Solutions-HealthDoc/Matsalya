import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.models.faq import FAQ
from app.models.faq_placement import FAQPlacement
from app.models.treatment import Treatment
from app.schemas.common import DataEnvelope, PaginatedDataEnvelope, PaginationMeta
from app.schemas.faq import (
    FAQAdmin,
    FAQBase,
    FAQCreate,
    FAQItem,
    FAQReorder,
    FAQUpdate,
    StandalonePage,
)
from app.services import revalidation

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]
ADMIN = [
    Depends(require_permission(permissions.CONTENT))
]  # every admin route; the public GET "" stays open
Page = uuid.UUID | str  # a treatment's id, or "faqs" / "second-opinion"
# Only the FAQs page groups its questions by category (its topic tabs). Treatment pages and the
# Second Opinion page show one list, so there the order ignores the category.
TOPIC_PAGE = "faqs"


def _on_page(page: Page):
    if isinstance(page, uuid.UUID):
        return FAQPlacement.treatment_id == page
    return FAQPlacement.page == page


def _pages(faq: FAQ) -> set[Page]:
    return {p.key for p in faq.placements}


def _treatment_ids(pages: set[Page]) -> set[uuid.UUID]:
    return {p for p in pages if isinstance(p, uuid.UUID)}


def _chosen_pages(on_faqs: bool, on_second_opinion: bool, treatment_ids) -> set[Page]:
    named = {"faqs": on_faqs, "second-opinion": on_second_opinion}
    return set(treatment_ids) | {page for page, ticked in named.items() if ticked}


async def _get_live_faq(db: AsyncSession, faq_id: uuid.UUID) -> FAQ:
    faq = await db.scalar(select(FAQ).where(FAQ.id == faq_id, FAQ.deleted_at.is_(None)))
    if faq is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FAQ not found")
    return faq


async def _set_pages(db: AsyncSession, faq: FAQ, pages: set[Page]) -> None:
    """Shows the FAQ on exactly these pages. A newly ticked page puts it last there."""
    if not pages:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Choose at least one page to show the FAQ on",
        )
    treatment_ids = _treatment_ids(pages)
    if treatment_ids:
        found = await db.scalars(
            select(Treatment.id).where(
                Treatment.id.in_(treatment_ids), Treatment.deleted_at.is_(None)
            )
        )
        if set(found.all()) != treatment_ids:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="treatment_ids must match existing treatments",
            )
    faq.placements = [p for p in faq.placements if p.key in pages]
    for page in pages - _pages(faq):
        end = await db.scalar(
            select(func.coalesce(func.max(FAQPlacement.order) + 1, 0)).where(_on_page(page))
        )
        faq.placements.append(FAQPlacement.on(page, end))


async def _refresh_public_faqs(
    db: AsyncSession, background_tasks: BackgroundTasks, pages: set[Page]
) -> None:
    """After commit: refresh /faqs, /second-opinion and these treatment pages (before and after
    the change). The "faqs" tag covers the FAQs on both /faqs and /second-opinion."""
    ids = _treatment_ids(pages)
    slugs = []
    if ids:
        slugs = (await db.scalars(select(Treatment.slug).where(Treatment.id.in_(ids)))).all()
    revalidation.schedule(background_tasks, revalidation.faq_tags(slugs))


@router.get(
    "",
    response_model=DataEnvelope[list[FAQItem]],
    summary="List published FAQs (Public)",
    description="FAQs shown on /faqs, on /second-opinion with ?page=second-opinion, or on one "
    "treatment's page with ?treatment=<slug>. Never returns drafts.",
)
async def list_faqs(
    db: DB,
    treatment: Annotated[str | None, Query(description="Treatment slug")] = None,
    page: Annotated[StandalonePage, Query(description="Used without ?treatment")] = "faqs",
):
    by_topic = not treatment and page == TOPIC_PAGE
    stmt = (
        select(FAQ, FAQPlacement.order)
        .join(FAQ.placements)
        .where(FAQ.status == "published", FAQ.deleted_at.is_(None))
        .order_by(*([FAQ.category] if by_topic else []), FAQPlacement.order)
    )
    if treatment:
        # Only a live treatment's page: a draft or deleted treatment shows none
        stmt = stmt.join(Treatment, FAQPlacement.treatment_id == Treatment.id).where(
            Treatment.slug == treatment,
            Treatment.status == "published",
            Treatment.deleted_at.is_(None),
        )
    else:
        stmt = stmt.where(FAQPlacement.page == page)
    rows = (await db.execute(stmt)).all()

    # FAQPage JSON-LD goes on one page per FAQ: the FAQs page if it's on it, otherwise the
    # Second Opinion page, otherwise its first published treatment page by slug (A-Z)
    live_slugs = {}
    if treatment:
        ids = {p for faq, _ in rows for p in _treatment_ids(_pages(faq))}
        live_slugs = dict(
            (
                await db.execute(
                    select(Treatment.id, Treatment.slug).where(
                        Treatment.id.in_(ids),
                        Treatment.status == "published",
                        Treatment.deleted_at.is_(None),
                    )
                )
            ).all()
        )

    def in_schema(faq: FAQ) -> bool:
        pages = _pages(faq)
        for named in ("faqs", "second-opinion"):
            if named in pages:
                return not treatment and page == named
        return bool(treatment) and min(live_slugs[p] for p in pages if p in live_slugs) == treatment

    data = [
        FAQItem(**FAQBase.model_validate(faq).model_dump(), order=order, in_schema=in_schema(faq))
        for faq, order in rows
    ]
    return {"data": data}


# Must stay above any future GET "/{faq_id}" route, or "all" would be read as an id
@router.get(
    "/all",
    dependencies=ADMIN,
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
    page_stmt = stmt.order_by(FAQ.category, FAQ.created_at).offset((page - 1) * page_size)
    faqs = (await db.execute(page_stmt.limit(page_size))).scalars().all()
    return PaginatedDataEnvelope(
        data=[FAQAdmin.model_validate(f) for f in faqs],
        meta=PaginationMeta(page=page, page_size=page_size, total=total),
    )


@router.post(
    "",
    dependencies=ADMIN,
    response_model=DataEnvelope[FAQAdmin],
    status_code=status.HTTP_201_CREATED,
    summary="Create FAQ as a draft (Admin)",
)
async def create_faq(faq_in: FAQCreate, db: DB):
    page_fields = {"on_faqs_page", "on_second_opinion_page", "treatment_ids"}
    faq = FAQ(**faq_in.model_dump(exclude=page_fields), status="draft")
    pages = _chosen_pages(faq_in.on_faqs_page, faq_in.on_second_opinion_page, faq_in.treatment_ids)
    await _set_pages(db, faq, pages)
    db.add(faq)
    await db.commit()
    await db.refresh(faq)
    # No cache refresh: a new FAQ is a draft, so no public page shows it yet
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


# Must stay above any future POST "/{faq_id}" route, or "reorder" would be read as an id
@router.post(
    "/reorder",
    dependencies=ADMIN,
    response_model=DataEnvelope[list[FAQAdmin]],
    summary="Reorder the FAQs on one page (Admin)",
    description="Send every FAQ on one page in the new order: on the FAQs page, every FAQ of one "
    "category; on a treatment or the Second Opinion page, all of them. Their order on that page "
    "becomes 0, 1, 2, ...",
)
async def reorder_faqs(body: FAQReorder, db: DB, background_tasks: BackgroundTasks):
    page = body.treatment_id or body.page
    group = [_on_page(page), FAQ.deleted_at.is_(None)]
    found = await db.execute(
        select(FAQPlacement, FAQ).join(FAQ).where(*group, FAQ.id.in_(body.ids))
    )
    by_id = {faq.id: (placement, faq) for placement, faq in found.all()}
    if len(by_id) != len(body.ids):  # unknown, deleted, or not on this page
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FAQ not found")

    if page == TOPIC_PAGE:  # each topic of the FAQs page has its own order
        categories = {faq.category for _, faq in by_id.values()}
        if len(categories) != 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="All FAQs must have the same category",
            )
        group.append(FAQ.category == categories.pop())
    group_size = await db.scalar(
        select(func.count()).select_from(FAQPlacement).join(FAQ).where(*group)
    )
    if group_size != len(body.ids):  # a missing FAQ would end up sharing a position
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Send every FAQ on the page (or topic), in the new order",
        )

    ordered = [by_id[faq_id] for faq_id in body.ids]
    for position, (placement, _) in enumerate(ordered):
        placement.order = position
    await db.commit()
    if any(faq.status == "published" for _, faq in ordered):
        await _refresh_public_faqs(db, background_tasks, {page})
    return DataEnvelope(data=[FAQAdmin.model_validate(faq) for _, faq in ordered])


@router.patch(
    "/{faq_id}",
    dependencies=ADMIN,
    response_model=DataEnvelope[FAQAdmin],
    summary="Edit FAQ; changes go live directly (Admin)",
)
async def update_faq(
    faq_id: uuid.UUID, faq_in: FAQUpdate, db: DB, background_tasks: BackgroundTasks
):
    faq = await _get_live_faq(db, faq_id)
    old_pages = _pages(faq)
    changes = faq_in.model_dump(exclude_unset=True)
    pages = _chosen_pages(
        changes.pop("on_faqs_page", "faqs" in old_pages),
        changes.pop("on_second_opinion_page", "second-opinion" in old_pages),
        changes.pop("treatment_ids", _treatment_ids(old_pages)),
    )
    await _set_pages(db, faq, pages)
    for field, value in changes.items():
        setattr(faq, field, value)
    await db.commit()
    await db.refresh(faq)
    if faq.status == "published":  # a draft isn't on any public page
        await _refresh_public_faqs(db, background_tasks, old_pages | _pages(faq))
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


@router.post(
    "/{faq_id}/publish",
    dependencies=ADMIN,
    response_model=DataEnvelope[FAQAdmin],
    summary="Publish FAQ (Admin)",
)
async def publish_faq(faq_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    faq = await _get_live_faq(db, faq_id)
    faq.status = "published"
    await db.commit()
    await db.refresh(faq)
    await _refresh_public_faqs(db, background_tasks, _pages(faq))
    return DataEnvelope(data=FAQAdmin.model_validate(faq))


@router.delete(
    "/{faq_id}",
    dependencies=ADMIN,
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete FAQ (Admin)",
)
async def delete_faq(faq_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    faq = await _get_live_faq(db, faq_id)
    faq.deleted_at = datetime.now(UTC)
    await db.commit()
    if faq.status == "published":  # a deleted draft was never on a public page
        await _refresh_public_faqs(db, background_tasks, _pages(faq))
