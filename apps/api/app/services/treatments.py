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

from app.models.base import utc_now
from app.models.faq import FAQ
from app.models.faq_placement import FAQPlacement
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
from app.services import publishing
from app.services.rich_text import has_text
from app.services.stories import slugify

LIVE = Treatment.deleted_at.is_(None)
# Taken by other pages: the website's /treatments/preview/[id] and the API's /treatments/admin
RESERVED_SLUGS = {"admin", "preview"}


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
        category=values["category"],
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
    if slug in RESERVED_SLUGS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"The address '{slug}' is reserved. Please choose another one.",
        )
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


def missing_for_publish(values: dict[str, Any]) -> list[str]:
    """What the clinical team still has to fill in before a treatment can go live."""
    checks = {
        "a title": values["title"],
        "a short description": (values["short_description"] or "").strip(),
        "the overview text": has_text(values["body"]),
        "at least one process step": values["process_steps"],
        "a group": values["category"],  # its tab on the Treatments page
    }
    return [name for name, ok in checks.items() if not ok]


async def publish_treatment(
    db: AsyncSession, treatment: Treatment, lock_version: int
) -> str | None:
    """Makes the treatment (and any pending edits) live. Returns the old slug if it changed."""
    if lock_version != treatment.lock_version:
        raise _conflict("This treatment was changed in another window. Reload it and try again.")
    values = draft_values(treatment)
    if missing := missing_for_publish(values):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Add " + ", ".join(missing) + " before publishing.",
        )
    # The image may have been deleted, or another treatment taken the address, since the edit
    await _check_media(db, values["featured_media_id"])
    await _check_slug_free(db, values["slug"], treatment.id)

    old_slug = treatment.slug if treatment.status == "published" else None
    for field, value in values.items():
        setattr(treatment, field, value)
    if old_slug and old_slug != treatment.slug:
        # The old web link keeps working: it will redirect to the new one
        await publishing.record_slug_redirect(db, "treatment", old_slug, treatment.slug)
    else:
        old_slug = None
    treatment.pending_changes = None
    treatment.status = "published"
    treatment.published_at = treatment.published_at or utc_now()
    treatment.lock_version += 1
    await _commit(db)
    await db.refresh(treatment)
    return old_slug


async def _take_off_faqs(db: AsyncSession, treatment_id: uuid.UUID) -> None:
    """Removes a deleted treatment from its FAQs' pages, so they can still be edited.
    An FAQ left on no page moves to the FAQs page as a draft: the admin still finds it, and
    nothing goes public by itself."""
    faqs = await db.scalars(
        select(FAQ)
        .join(FAQ.placements)
        .where(FAQPlacement.treatment_id == treatment_id, FAQ.deleted_at.is_(None))
    )
    for faq in faqs.unique().all():
        faq.placements = [p for p in faq.placements if p.treatment_id != treatment_id]
        if not faq.placements:
            end = await db.scalar(
                select(func.coalesce(func.max(FAQPlacement.order) + 1, 0)).where(
                    FAQPlacement.page == "faqs"
                )
            )
            faq.placements.append(FAQPlacement.on("faqs", end))
            faq.status = "draft"


async def delete_treatment(db: AsyncSession, treatment: Treatment) -> bool:
    """Soft-deletes the treatment. Returns True if it was on the public site."""
    treatment.deleted_at = utc_now()
    # Let go of the image, so the media library can delete it (the link is ON DELETE RESTRICT)
    treatment.featured_media_id = None
    treatment.pending_changes = None
    await _take_off_faqs(db, treatment.id)
    await db.commit()
    return treatment.status == "published"
