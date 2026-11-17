"""Hides story videos that were removed from YouTube or Vimeo (spec §9.5).

When a story page is built, the API asks the host's oEmbed endpoint whether the video still
exists. A removed or private video answers 404, 401 or 403, and the story is sent without it,
so the page shows no video section and no "Video unavailable" placeholder. The website caches
the page for at most an hour, so a removed video disappears within that time.

Any other answer (a timeout, a 5xx, YouTube being unreachable) keeps the video: a short outage
must not hide every video on the site.
"""

import logging
from urllib.parse import urlparse

import httpx

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 3.0
GONE = {401, 403, 404}  # removed, private, or embedding turned off
OEMBED = {
    "youtube.com": "https://www.youtube.com/oembed",
    "youtu.be": "https://www.youtube.com/oembed",
    "vimeo.com": "https://vimeo.com/api/oembed.json",
    "player.vimeo.com": "https://vimeo.com/api/oembed.json",
}


def _oembed_endpoint(url: str) -> str | None:
    host = (urlparse(url).hostname or "").lower().removeprefix("www.").removeprefix("m.")
    return OEMBED.get(host)


async def video_available(url: str) -> bool:
    """False only when the host says the video is gone. Unknown hosts count as available."""
    endpoint = _oembed_endpoint(url)
    if endpoint is None:
        return True
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS) as client:
            response = await client.get(endpoint, params={"url": url, "format": "json"})
    except httpx.HTTPError as exc:
        logger.warning("Could not check story video %s: %s", url, exc)
        return True
    if response.status_code in GONE:
        logger.info("Story video %s is no longer available (HTTP %s)", url, response.status_code)
        return False
    return True
