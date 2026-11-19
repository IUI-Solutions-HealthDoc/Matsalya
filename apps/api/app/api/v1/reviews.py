import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_admin
from app.core.database import get_db
from app.core.rate_limit import enforce_rate_limit, get_client_ip
from app.models.base import utc_now
from app.models.review import Review
from app.schemas.common import DataEnvelope
from app.schemas.review import (
    ReviewAdmin,
    ReviewCreate,
    ReviewItem,
    ReviewPage,
    ReviewUpdate,
    display_name,
)
from app.services import revalidation
from app.services.turnstile import verify_turnstile_token

router = APIRouter()

DB = Annotated[AsyncSession, Depends(get_db)]
ADMIN = [Depends(require_admin)]  # every admin route; sending and the public list stay open
PAGE_LIMITS = {"home": 6, "about": 10}  # how many each page's spotlight shows
ON_PAGE = {"home": Review.on_homepage, "about": Review.on_about}


async def _get_review(db: AsyncSession, review_id: uuid.UUID) -> Review:
    review = await db.get(Review, review_id)
    if review is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
    return review


def _refresh_if_public(background_tasks: BackgroundTasks, was_public: bool) -> None:
    """After commit: refresh the Homepage and About reviews, unless only pending ones changed."""
    if was_public:
        revalidation.schedule(background_tasks, revalidation.review_tags())


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Send a review (Public)",
    description="Saved as pending: nothing appears on the website until an admin publishes it.",
)
async def create_review(review_in: ReviewCreate, request: Request, db: DB) -> None:
    client_ip = get_client_ip(request)
    await enforce_rate_limit(db=db, key=f"review:{client_ip}", limit=3, window_seconds=600)
    if review_in.honeypot and review_in.honeypot.strip():
        return  # a bot: look successful, save nothing
    if not await verify_turnstile_token(review_in.turnstile_token, client_ip):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Security check failed. Please refresh the page and try again.",
        )
    fields = review_in.model_dump(include={"name", "body", "rating"})
    db.add(Review(**fields, status="pending", consent_at=utc_now()))
    await db.commit()


@router.get(
    "",
    response_model=DataEnvelope[list[ReviewItem]],
    summary="List published reviews for a page (Public)",
    description="Published reviews ticked for the Homepage or About page, newest first.",
)
async def list_reviews(db: DB, page: Annotated[ReviewPage, Query()]):
    stmt = (
        select(Review)
        .where(Review.status == "published", ON_PAGE[page].is_(True))
        .order_by(Review.published_at.desc())
        .limit(PAGE_LIMITS[page])
    )
    reviews = (await db.execute(stmt)).scalars().all()
    data = [
        ReviewItem(id=r.id, display_name=display_name(r.name), body=r.body, rating=r.rating)
        for r in reviews
    ]
    return {"data": data}


# Must stay above the "/{review_id}" routes, or "all" would be read as an id
@router.get(
    "/all",
    response_model=DataEnvelope[list[ReviewAdmin]],
    dependencies=ADMIN,
    summary="List reviews by status (Admin)",
)
async def list_all_reviews(
    db: DB, status_: Annotated[Literal["pending", "published"], Query(alias="status")] = "pending"
):
    stmt = select(Review).where(Review.status == status_).order_by(Review.created_at.desc())
    return {"data": (await db.execute(stmt)).scalars().all()}


@router.patch(
    "/{review_id}",
    response_model=DataEnvelope[ReviewAdmin],
    dependencies=ADMIN,
    summary="Edit a review (Admin)",
    description="Shorten it, remove private details, or choose its pages. A published review changes "
    "on the website straight away.",
)
async def update_review(
    review_id: uuid.UUID, review_in: ReviewUpdate, db: DB, background_tasks: BackgroundTasks
):
    review = await _get_review(db, review_id)
    for field, value in review_in.model_dump(exclude_unset=True).items():
        setattr(review, field, value)
    await db.commit()
    await db.refresh(review)
    _refresh_if_public(background_tasks, review.status == "published")
    return {"data": review}


@router.post(
    "/{review_id}/publish",
    response_model=DataEnvelope[ReviewAdmin],
    dependencies=ADMIN,
    summary="Publish a review (Admin)",
)
async def publish_review(review_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    review = await _get_review(db, review_id)
    review.status, review.published_at = "published", review.published_at or utc_now()
    await db.commit()
    await db.refresh(review)
    _refresh_if_public(background_tasks, True)
    return {"data": review}


@router.post(
    "/{review_id}/unpublish",
    response_model=DataEnvelope[ReviewAdmin],
    dependencies=ADMIN,
    summary="Take a review off the website (Admin)",
)
async def unpublish_review(review_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    review = await _get_review(db, review_id)
    was_public = review.status == "published"
    review.status = "pending"
    await db.commit()
    await db.refresh(review)
    _refresh_if_public(background_tasks, was_public)
    return {"data": review}


@router.delete(
    "/{review_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=ADMIN,
    summary="Delete a review (Admin)",
)
async def delete_review(review_id: uuid.UUID, db: DB, background_tasks: BackgroundTasks):
    review = await _get_review(db, review_id)
    was_public = review.status == "published"
    await db.delete(review)
    await db.commit()
    _refresh_if_public(background_tasks, was_public)
