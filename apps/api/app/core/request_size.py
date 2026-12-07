"""Request size limit: the API refuses a request body over the limit (413) instead of reading it.

FastAPI reads a whole body into memory before checking any field, so without this one huge request
could use up the server's memory. A stated size (Content-Length) over the limit is refused before
reading; a body sent without one is counted as it arrives and stopped at the limit.
"""

from fastapi import HTTPException, status
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.services.media import MAX_FILE_SIZE

MAX_BODY = 1024 * 1024  # 1MB: far more than any form or article needs
# A file upload: the 10MB file plus room for the form around it
UPLOAD_PATH = "/api/v1/media/upload"
MAX_UPLOAD_BODY = MAX_FILE_SIZE + 64 * 1024
TOO_LARGE = "This request is too large."


class RequestSizeLimitMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        limit = MAX_UPLOAD_BODY if scope["path"] == UPLOAD_PATH else MAX_BODY

        stated = dict(scope["headers"]).get(b"content-length")
        if stated is not None and (not stated.isdigit() or int(stated) > limit):
            refusal = JSONResponse(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE, content={"detail": TOO_LARGE}
            )
            await refusal(scope, receive, send)
            return

        received = 0

        async def counted_receive() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    # Raised while the route reads the body; FastAPI turns it into the 413 reply
                    raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, TOO_LARGE)
            return message

        await self.app(scope, counted_receive, send)
