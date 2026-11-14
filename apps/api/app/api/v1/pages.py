import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.media import MediaAttachment
from app.models.page import Page
from app.schemas.common import DataEnvelope
from app.schemas.page import GalleryImage, PageRead

router = APIRouter()


async def _gallery(db: AsyncSession, page_id: uuid.UUID) -> list[GalleryImage]:
    """The page's gallery photos (MediaAttachment rows), in display order."""
    stmt = (
        select(MediaAttachment)
        .where(
            MediaAttachment.entity_type == "page",
            MediaAttachment.entity_id == page_id,
            MediaAttachment.category == "gallery",
        )
        .order_by(MediaAttachment.order)
        .options(selectinload(MediaAttachment.media))  # async sessions can't lazy-load
    )
    attachments = (await db.execute(stmt)).scalars().all()
    return [
        GalleryImage(
            url=a.media.url,
            alt_text=a.media.alt_text,
            width=a.media.width,
            height=a.media.height,
            caption=a.caption,
        )
        for a in attachments
    ]


@router.get(
    "/{slug}",
    response_model=DataEnvelope[PageRead],
    summary="Get published page by slug (Public)",
    description="A live static page such as about, facility or privacy-policy, with its gallery.",
)
async def get_page(slug: str, db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = select(Page).where(
        Page.slug == slug.strip().lower(),
        Page.status == "published",
        Page.deleted_at.is_(None),
    )
    page = (await db.execute(stmt)).scalars().first()
    if page is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Page with slug '{slug}' not found",
        )
    data = PageRead.model_validate(page)
    data.gallery = await _gallery(db, page.id)
    return {"data": data}
