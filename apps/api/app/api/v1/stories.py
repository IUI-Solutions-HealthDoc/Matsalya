import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.auth import require_admin
from app.core.database import get_db
from app.models.success_story import SuccessStory
from app.schemas.common import DataEnvelope, PaginatedDataEnvelope, PaginationMeta
from app.schemas.success_story import (
    StoryAdmin,
    StoryAdminListItem,
    StoryCreate,
    StoryDetail,
    StoryListItem,
    StoryPublish,
    StoryUpdate,
)
from app.services import publishing, revalidation
from app.services import stories as story_service
from app.services.video import video_available

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]
ADMIN = [Depends(require_admin)]


# Live stories the patient consented to
PUBLIC = (
    SuccessStory.status == "published",
    SuccessStory.deleted_at.is_(None),
    # Publishing already requires consent; this keeps the rule even if a row slips past
    SuccessStory.consent_obtained.is_(True),
)


async def _was_removed(db: AsyncSession, slug: str) -> bool:
    """True if a story that was once on the website had this address and has been deleted."""
    stmt = select(SuccessStory.id).where(
        SuccessStory.slug == slug,
        SuccessStory.deleted_at.is_not(None),
        SuccessStory.published_at.is_not(None),
    )
    return await db.scalar(stmt.limit(1)) is not None


def _public_stories() -> Select[tuple[SuccessStory]]:
    """Public stories with image and treatment preloaded."""
    return (
        select(SuccessStory)
        .where(*PUBLIC)
        .options(
            selectinload(SuccessStory.featured_media),
            selectinload(SuccessStory.treatment),
        )
    )


@router.get(
    "",
    response_model=PaginatedDataEnvelope[StoryListItem],
    summary="List published success stories (Public)",
    description="Live, consent-verified stories for /success-stories, featured first, then "
    "newest. The homepage shows the first 3 (page_size=3).",
)
async def list_stories(
    db: DB,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 9,
):
    total = await db.scalar(select(func.count()).select_from(SuccessStory).where(*PUBLIC))
    stmt = (
        _public_stories()
        .order_by(
            SuccessStory.is_featured.desc(),
            SuccessStory.published_at.desc().nulls_last(),
            SuccessStory.title,
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    stories = (await db.execute(stmt)).scalars().all()
    return {
        "data": [StoryListItem.model_validate(s) for s in stories],
        "meta": PaginationMeta(page=page, page_size=page_size, total=total or 0),
    }


# /admin routes must stay above /{slug}, or "admin" would be read as a story slug
@router.get(
    "/admin",
    response_model=DataEnvelope[list[StoryAdminListItem]],
    dependencies=ADMIN,
    summary="List all stories, drafts included (Admin)",
)
async def list_admin_stories(db: DB):
    stmt = (
        select(SuccessStory)
        .where(SuccessStory.deleted_at.is_(None))
        .order_by(SuccessStory.updated_at.desc())
    )
    stories = (await db.execute(stmt)).scalars().all()
    return {"data": [story_service.to_list_item(s) for s in stories]}


@router.get(
    "/admin/{story_id}",
    response_model=DataEnvelope[StoryAdmin],
    dependencies=ADMIN,
    summary="Get one story for the editor (Admin)",
)
async def get_admin_story(story_id: uuid.UUID, db: DB):
    story = await story_service.get_story(db, story_id)
    return {"data": await story_service.to_admin(db, story)}


@router.get(
    "/{slug}",
    response_model=DataEnvelope[StoryDetail],
    summary="Get a published success story (Public)",
    description="One live story for its /success-stories/[slug] page. video_url is null when "
    "the video was removed from YouTube or Vimeo. A renamed story's old "
    "address answers 307 to the new one; a deleted story answers 410, so the website can send "
    "visitors to the stories list. Drafts and stories without consent return 404.",
    responses={307: {"description": "Renamed: see Location"}, 410: {"description": "Deleted"}},
)
async def get_story(slug: str, db: DB):
    slug = slug.strip().lower()
    stmt = _public_stories().where(SuccessStory.slug == slug)
    story = (await db.execute(stmt)).scalar_one_or_none()
    if story is None:
        new_slug = await publishing.get_slug_redirect(db, story_service.STORY_REDIRECTS, slug)
        if new_slug and new_slug != slug:
            return RedirectResponse(
                url=f"/api/v1/stories/{new_slug}",
                status_code=status.HTTP_307_TEMPORARY_REDIRECT,
            )
        if await _was_removed(db, slug):
            raise HTTPException(status_code=status.HTTP_410_GONE, detail="Story removed")
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Story not found")
    detail = StoryDetail.model_validate(story)
    treatment = story.treatment
    if treatment is not None and (treatment.status != "published" or treatment.deleted_at):
        detail.treatment = None  # its page would be a 404, so don't link to it
    return {"data": await _without_removed_video(detail)}


async def _without_removed_video(detail: StoryDetail) -> StoryDetail:
    """Drops a video that was removed from YouTube or Vimeo, so the page hides it (spec §9.5)."""
    if detail.video_url and not await video_available(detail.video_url):
        detail.video_url = None
    return detail


@router.post(
    "",
    response_model=DataEnvelope[StoryAdmin],
    status_code=status.HTTP_201_CREATED,
    dependencies=ADMIN,
    summary="Create a story as a draft (Admin)",
)
async def create_story(story_in: StoryCreate, db: DB):
    story = await story_service.create_story(db, story_in)
    # No cache refresh: a new story is a draft, so no public page shows it yet
    return {"data": await story_service.to_admin(db, story)}


@router.patch(
    "/{story_id}",
    response_model=DataEnvelope[StoryAdmin],
    dependencies=ADMIN,
    summary="Save edits to a story (Admin)",
    description="Edits to a live story are kept as a draft until it is published. "
    "Returns 409 if lock_version is out of date.",
)
async def update_story(
    story_id: uuid.UUID, story_in: StoryUpdate, db: DB, background_tasks: BackgroundTasks
):
    story = await story_service.get_story(db, story_id)
    if await story_service.update_story(db, story, story_in):
        revalidation.schedule(background_tasks, revalidation.story_tags())
    return {"data": await story_service.to_admin(db, story)}


@router.post(
    "/{story_id}/publish",
    response_model=DataEnvelope[StoryAdmin],
    dependencies=ADMIN,
    summary="Publish a story and its pending edits (Admin)",
    description="Refused with 422 unless consent_obtained is true.",
)
async def publish_story(
    story_id: uuid.UUID, body: StoryPublish, db: DB, background_tasks: BackgroundTasks
):
    story = await story_service.get_story(db, story_id)
    await story_service.publish_story(db, story, body.lock_version)
    revalidation.schedule(background_tasks, revalidation.story_tags())
    return {"data": await story_service.to_admin(db, story)}


@router.delete(
    "/{story_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=ADMIN,
    summary="Soft-delete a story (Admin)",
    description="Used when a family withdraws consent (spec §9.5).",
)
async def delete_story(story_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    story = await story_service.get_story(db, story_id)
    if await story_service.delete_story(db, story):
        revalidation.schedule(background_tasks, revalidation.story_tags())
