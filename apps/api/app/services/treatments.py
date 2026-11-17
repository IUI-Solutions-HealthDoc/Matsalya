"""Admin treatment management: drafts and edits to live treatments (spec §7.1).

A draft treatment is edited in place. A published treatment keeps its live page while edits
wait in pending_changes; publishing merges them.
"""

import uuid
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.media import Media
from app.models.treatment import Treatment
from app.schemas.media import MediaRead
from app.schemas.treatment import (
    CONTENT_FIELDS,
    TreatmentAdmin,
    TreatmentAdminListItem,
    TreatmentCreate,
    TreatmentUpdate,
)
from app.services.stories import slugify

LIVE = Treatment.deleted_at.is_(None)


def draft_values(treatment: Treatment) -> dict[str, Any]:
    """The public fields as the admin is editing them: live values plus pending edits."""
    values = {field: getattr(treatment, field) for field in CONTENT_FIELDS}
    if treatment.pending_changes:
        # Parse back from JSON so ids and nested values have their proper types
        pending = TreatmentUpdate.model_validate({"lock_version": 0, **treatment.pending_changes})
        values.update(pending.model_dump(exclude_unset=True, exclude={"lock_version"}))
    return values


def to_list_item(treatment: Treatment) -> TreatmentAdminListItem:
    values = draft_values(treatment)
    return TreatmentAdminListItem(
        id=treatment.id,
        slug=values["slug"],
        title=values["title"],
        status=treatment.status,
        has_pending_changes=bool(treatment.pending_changes),
        order=treatment.order,
        updated_at=treatment.updated_at,
    )


async def to_admin(db: AsyncSession, treatment: Treatment) -> TreatmentAdmin:
    values = draft_values(treatment)
    media = (
        await db.get(Media, values["featured_media_id"]) if values["featured_media_id"] else None
    )
    return TreatmentAdmin(
        **to_list_item(treatment).model_dump(),
        short_description=values["short_description"],
        featured_media_id=values["featured_media_id"],
        featured_media=MediaRead.model_validate(media) if media else None,
        who_its_for=values["who_its_for"] or [],  # the JSON columns may be empty (NULL)
        process_steps=values["process_steps"] or [],
        body=values["body"],
        meta_title=values["meta_title"],
        meta_description=values["meta_description"],
        published_at=treatment.published_at,
        lock_version=treatment.lock_version,
    )


async def get_treatment(db: AsyncSession, treatment_id: uuid.UUID) -> Treatment:
    treatment = await db.scalar(select(Treatment).where(Treatment.id == treatment_id, LIVE))
    if treatment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Treatment not found")
    return treatment


def _conflict(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)


async def _check_media(db: AsyncSession, media_id: uuid.UUID | None) -> None:
    if media_id is not None and await db.get(Media, media_id) is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="featured_media_id does not match an existing image",
        )


async def _check_slug_free(db: AsyncSession, slug: str, treatment_id: uuid.UUID | None) -> None:
    """Slugs are unique among live treatments (soft-deleted ones don't count)."""
    stmt = select(Treatment.id).where(Treatment.slug == slug, LIVE)
    if treatment_id is not None:
        stmt = stmt.where(Treatment.id != treatment_id)
    if await db.scalar(stmt) is not None:
        raise _conflict(f"The address '{slug}' is already used by another treatment")


async def _commit(db: AsyncSession) -> None:
    try:
        await db.commit()
    except IntegrityError:
        # Another save took the same slug between our check and this commit
        await db.rollback()
        raise _conflict("That address is already used by another treatment") from None


async def create_treatment(db: AsyncSession, treatment_in: TreatmentCreate) -> Treatment:
    values = treatment_in.model_dump()
    values["slug"] = values["slug"] or slugify(values["title"])
    if not values["slug"]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Add a title with letters or numbers, or set the address",
        )
    await _check_media(db, values["featured_media_id"])
    await _check_slug_free(db, values["slug"], None)

    end = await db.scalar(select(func.coalesce(func.max(Treatment.order) + 1, 0)).where(LIVE))
    treatment = Treatment(**values, order=end, status="draft", lock_version=1)
    db.add(treatment)
    await _commit(db)
    await db.refresh(treatment)
    return treatment


async def update_treatment(
    db: AsyncSession, treatment: Treatment, treatment_in: TreatmentUpdate
) -> None:
    """Saves the edit. A live treatment's page doesn't change until it is published."""
    if treatment_in.lock_version != treatment.lock_version:
        raise _conflict("This treatment was changed in another window. Reload it and try again.")
    changes = treatment_in.model_dump(exclude_unset=True, exclude={"lock_version"})
    await _check_media(db, changes.get("featured_media_id"))
    if "slug" in changes:
        await _check_slug_free(db, changes["slug"], treatment.id)

    if treatment.status == "published":
        json_changes = treatment_in.model_dump(mode="json", include=set(changes))
        treatment.pending_changes = {**(treatment.pending_changes or {}), **json_changes}
    else:
        for field, value in changes.items():
            setattr(treatment, field, value)
    treatment.lock_version += 1
    await _commit(db)
    await db.refresh(treatment)
