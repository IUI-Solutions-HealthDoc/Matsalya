from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.success_story import SuccessStory
from app.schemas.common import DataEnvelope
from app.schemas.success_story import StoryDetail, StoryListItem

router = APIRouter()


def _public_stories() -> Select[tuple[SuccessStory]]:
    """Live stories the patient consented to, with image and treatment preloaded."""
    return (
        select(SuccessStory)
        .where(
            SuccessStory.status == "published",
            SuccessStory.deleted_at.is_(None),
            # Publishing already requires consent; this keeps the rule even if a row slips past
            SuccessStory.consent_obtained.is_(True),
        )
        .options(
            selectinload(SuccessStory.featured_media),
            selectinload(SuccessStory.treatment),
        )
    )


@router.get(
    "",
    response_model=DataEnvelope[list[StoryListItem]],
    summary="List published success stories (Public)",
    description="All live, consent-verified stories for /success-stories, featured first.",
)
async def list_stories(db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = _public_stories().order_by(
        SuccessStory.is_featured.desc(),
        SuccessStory.published_at.desc().nulls_last(),
        SuccessStory.title,
    )
    stories = (await db.execute(stmt)).scalars().all()
    return {"data": [StoryListItem.model_validate(s) for s in stories]}


@router.get(
    "/{slug}",
    response_model=DataEnvelope[StoryDetail],
    summary="Get a published success story (Public)",
    description="One live story for its /success-stories/[slug] page. Drafts, deleted "
    "stories and stories without consent return 404, the same as an unknown slug.",
)
async def get_story(slug: str, db: Annotated[AsyncSession, Depends(get_db)]):
    stmt = _public_stories().where(SuccessStory.slug == slug)
    story = (await db.execute(stmt)).scalar_one_or_none()
    if story is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Story not found")
    return {"data": StoryDetail.model_validate(story)}
