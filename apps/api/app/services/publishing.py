"""Publishing and URL management utilities (ARCHITECTURE.md sections 6.1 and 9.2).

Handles slug redirect registration, redirect chain flattening, cycle prevention,
and redirect lookup for renamed entities.
"""

import re
import uuid

from fastapi import HTTPException, status
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.slug_redirect import SlugRedirect

RESERVED_SLUGS = {"admin", "preview"}


def check_not_reserved(slug: str) -> None:
    if slug in RESERVED_SLUGS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"The address '{slug}' is reserved. Please choose another one.",
        )


def slugify(text: str) -> str:
    """Generate a URL-friendly lowercase ASCII slug from title."""
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


async def record_slug_redirect(
    db: AsyncSession,
    entity_type: str,
    old_slug: str,
    new_slug: str,
) -> SlugRedirect | None:
    """Record a redirect when an entity's slug changes, flattening any chains.

    Example:
    1. 'intro-ivf' -> 'ivf-guide' is recorded.
    2. Later 'ivf-guide' -> 'ivf-treatment' is changed.
    3. Existing redirects pointing to 'ivf-guide' are updated to point to 'ivf-treatment'.
    4. Any direct loop ('ivf-treatment' -> 'ivf-treatment' or circular) is cleaned up.
    """
    cleaned_old = old_slug.strip().lower()
    cleaned_new = new_slug.strip().lower()
    if not cleaned_old or not cleaned_new or cleaned_old == cleaned_new:
        return None

    # 1. Break any reverse loop: if there's already a redirect new -> old, remove it
    await db.execute(
        delete(SlugRedirect).where(
            SlugRedirect.entity_type == entity_type,
            SlugRedirect.old_slug == cleaned_new,
            SlugRedirect.new_slug == cleaned_old,
        )
    )

    # 2. Flatten chains: any previous redirects that pointed to cleaned_old now point directly to cleaned_new
    await db.execute(
        update(SlugRedirect)
        .where(
            SlugRedirect.entity_type == entity_type,
            SlugRedirect.new_slug == cleaned_old,
        )
        .values(new_slug=cleaned_new)
    )

    # 3. Check if a redirect already exists for this exact old_slug
    res = await db.execute(
        select(SlugRedirect).where(
            SlugRedirect.entity_type == entity_type,
            SlugRedirect.old_slug == cleaned_old,
        )
    )
    existing = res.scalar_one_or_none()
    if existing and hasattr(existing, "new_slug"):
        existing.new_slug = cleaned_new
        return existing

    redirect = SlugRedirect(
        id=uuid.uuid4(),
        entity_type=entity_type,
        old_slug=cleaned_old,
        new_slug=cleaned_new,
    )
    db.add(redirect)
    return redirect


async def get_slug_redirect(
    db: AsyncSession,
    entity_type: str,
    old_slug: str,
) -> str | None:
    """Look up if this old slug has a redirect to a newer slug."""
    cleaned = old_slug.strip().lower()
    stmt = select(SlugRedirect).where(
        SlugRedirect.entity_type == entity_type,
        SlugRedirect.old_slug == cleaned,
    )
    result = await db.execute(stmt)
    redirect = result.scalar_one_or_none()
    if redirect and isinstance(getattr(redirect, "new_slug", None), str):
        return redirect.new_slug
    return None
