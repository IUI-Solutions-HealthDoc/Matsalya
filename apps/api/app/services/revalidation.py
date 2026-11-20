"""Refreshes cached public pages after content changes (ARCHITECTURE.md section 9.2).

After a change is committed, the API sends the affected cache tags to the website's
POST /api/revalidate route with the shared secret. The browser never calls that route.
A failed refresh is logged, never raised: the change is already saved, and the cached
page expires on its own within the hour.
"""

import logging
from collections.abc import Iterable

import httpx
from fastapi import BackgroundTasks

from app.core.config import settings

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 5
HOME_PAGES = {"about", "facility"}  # static pages that are also shown on the home page


def _old_slug(prefix: str, slug: str, old_slug: str | None) -> list[str]:
    """A renamed item's old URL may still be cached, so refresh that tag too."""
    return [f"{prefix}:{old_slug}"] if old_slug and old_slug != slug else []


# Dependency map: which cache tags a change (or delete) of each content type affects.
# Deletes use the same tags: the item, its list page and the pages it appeared on.


def treatment_tags(slug: str, old_slug: str | None = None) -> list[str]:
    # treatment:{slug} also covers the FAQ list on that treatment's page; "stories" because
    # story cards and the stories filter show the treatment's name
    return [
        "treatments",
        f"treatment:{slug}",
        "home",
        "stories",
        *_old_slug("treatment", slug, old_slug),
    ]


def faq_tags(treatment_slugs: Iterable[str | None] = ()) -> list[str]:
    """The FAQs page, plus every treatment page the FAQ is (or was) shown on."""
    return ["faqs", *(f"treatment:{slug}" for slug in treatment_slugs if slug)]


def blog_tags(slug: str, old_slug: str | None = None) -> list[str]:
    return ["blog", f"blog:{slug}", "home", *_old_slug("blog", slug, old_slug)]


def story_tags() -> list[str]:
    return ["stories", "home"]


def stat_tags() -> list[str]:
    return ["stats", "home"]


def review_tags() -> list[str]:
    """Reviews show on the Homepage and the About page."""
    return ["reviews", "home", "page:about"]


def settings_tags() -> list[str]:
    return ["settings", "home"]


def page_tags(slug: str, old_slug: str | None = None) -> list[str]:
    home = ["home"] if slug in HOME_PAGES else []
    return ["pages", f"page:{slug}", *home, *_old_slug("page", slug, old_slug)]


async def revalidate(tags: Iterable[str]) -> None:
    """Asks the website to drop these cached tags. Logs failures instead of raising."""
    unique = list(dict.fromkeys(tags))  # remove repeats, keep order
    if not unique:
        return
    url = f"{settings.FRONTEND_URL.rstrip('/')}/api/revalidate"
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS) as client:
            response = await client.post(
                url,
                json={"tags": unique},
                headers={"x-revalidate-secret": settings.REVALIDATE_SECRET},
            )
            response.raise_for_status()
    except (httpx.HTTPError, httpx.InvalidURL) as error:  # the secret is never logged
        logger.warning("Revalidation failed for tags %s: %s", unique, error)


def schedule(background_tasks: BackgroundTasks, tags: Iterable[str]) -> None:
    """Runs revalidate() after the response is sent, so the admin never waits for it.

    Call this only after db.commit(), so the website never re-reads unsaved data.
    """
    background_tasks.add_task(revalidate, list(tags))
