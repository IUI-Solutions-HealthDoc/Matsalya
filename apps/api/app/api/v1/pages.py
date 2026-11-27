import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.models.page import Page
from app.schemas.common import DataEnvelope
from app.schemas.page import (
    GalleryImage,
    PageAdmin,
    PageAdminListItem,
    PagePublish,
    PageRead,
    PageUpdate,
)
from app.services import page_gallery as gallery_service
from app.services import pages as page_service
from app.services import revalidation

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]
ADMIN = [Depends(require_permission(permissions.CONTENT))]


async def _gallery(db: AsyncSession, page_id: uuid.UUID) -> list[GalleryImage]:
    """The page's gallery photos for the public site, in display order."""
    return [
        GalleryImage(
            url=a.media.url,
            alt_text=a.media.alt_text,
            width=a.media.width,
            height=a.media.height,
            caption=a.caption,
        )
        for a in await gallery_service.list_photos(db, page_id)
    ]


# /admin routes must stay above /{slug}, or "admin" would be read as a page slug
@router.get(
    "/admin",
    response_model=DataEnvelope[list[PageAdminListItem]],
    dependencies=ADMIN,
    summary="List the static pages (Admin)",
)
async def list_admin_pages(db: DB):
    stmt = select(Page).where(Page.deleted_at.is_(None)).order_by(Page.is_legal, Page.title)
    pages = (await db.execute(stmt)).scalars().all()
    return {"data": [page_service.to_list_item(p) for p in pages]}


@router.get(
    "/admin/{page_id}",
    response_model=DataEnvelope[PageAdmin],
    dependencies=ADMIN,
    summary="Get one page for the editor (Admin)",
)
async def get_admin_page(page_id: uuid.UUID, db: DB):
    page = await page_service.get_page(db, page_id)
    return await _admin_view(db, page)


async def _admin_view(db: AsyncSession, page: Page) -> dict:
    return {"data": page_service.to_admin(page, await gallery_service.draft_gallery(db, page))}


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


@router.patch(
    "/{page_id}",
    response_model=DataEnvelope[PageAdmin],
    dependencies=ADMIN,
    summary="Save edits to a page (Admin)",
    description="Edits to a live page are kept as a draft until it is published. "
    "Returns 409 if lock_version is out of date.",
)
async def update_page(page_id: uuid.UUID, page_in: PageUpdate, db: DB):
    page = await page_service.get_page(db, page_id)
    # No cache refresh: edits to a live page (text and gallery) wait for publish, and the
    # legal review fields are never shown on the website
    await page_service.update_page(db, page, page_in)
    return await _admin_view(db, page)


@router.post(
    "/{page_id}/publish",
    response_model=DataEnvelope[PageAdmin],
    dependencies=ADMIN,
    summary="Publish a page and its pending edits (Admin)",
    description="Legal pages save the published text as a new numbered version. "
    "Refused with 422 when there is nothing to publish or the page has no content.",
)
async def publish_page(
    page_id: uuid.UUID, body: PagePublish, db: DB, background_tasks: BackgroundTasks
):
    page = await page_service.get_page(db, page_id)
    await page_service.publish_page(db, page, body.lock_version)
    revalidation.schedule(background_tasks, revalidation.page_tags(page.slug))
    return await _admin_view(db, page)
