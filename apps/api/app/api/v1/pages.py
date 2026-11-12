from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.page import Page
from app.schemas.common import DataEnvelope
from app.schemas.page import PageRead

router = APIRouter()


@router.get(
    "/{slug}",
    response_model=DataEnvelope[PageRead],
    summary="Get published page by slug (Public)",
    description="A live static page such as about, facility or privacy-policy.",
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
    return {"data": PageRead.model_validate(page)}
