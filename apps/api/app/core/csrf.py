"""CSRF protection (ARCHITECTURE §10): a request that changes data must come from our own website.

A browser labels every POST, PUT, PATCH and DELETE with the address of the page that sent it
(Origin), and a page can't fake it. Such a request is accepted only when that address is exactly one
of ALLOWED_ORIGINS; when a browser leaves Origin out, the Referer's address is used instead, and a
request with neither is refused. Exact matching matters: evil.matsalya.com, http:// instead of
https:// or another port are different addresses. Reads (GET, HEAD) and CORS pre-flights (OPTIONS)
are never checked, and the API's own calls out to the website don't pass through here.
"""

from urllib.parse import urlsplit

from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.core.config import settings

CHANGES_DATA = {"POST", "PUT", "PATCH", "DELETE"}


def _address(url: str) -> str | None:
    """scheme://host[:port] of a URL, the form an Origin header takes."""
    parts = urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}".lower() if parts.scheme and parts.netloc else None


def sender(request: Request) -> str | None:
    """The website a request came from: its Origin, else its Referer's address."""
    origin = request.headers.get("origin")
    if origin:
        return origin.rstrip("/").lower()  # "null" (e.g. a sandboxed frame) stays and fails
    referer = request.headers.get("referer")
    return _address(referer) if referer else None


class OriginCheckMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        ours = {address.rstrip("/").lower() for address in settings.ALLOWED_ORIGINS}
        if request.method in CHANGES_DATA and sender(request) not in ours:
            return JSONResponse(
                status_code=403,
                content={"detail": "This request didn't come from the Matsalya website."},
            )
        return await call_next(request)
