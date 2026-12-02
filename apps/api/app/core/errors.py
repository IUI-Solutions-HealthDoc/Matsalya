"""API-wide error replies."""

from fastapi import Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError

# Postgres "character_not_in_repertoire": text holding a null character (\0), which Postgres
# can neither store nor search for. It can come from any address, search or form.
NULL_CHARACTER = "22021"


def _sqlstate(exc: DBAPIError) -> str | None:
    driver_error = exc.orig
    return getattr(driver_error, "sqlstate", None) or getattr(
        getattr(driver_error, "__cause__", None), "sqlstate", None
    )


def has_null_character(exc: DBAPIError) -> bool:
    return _sqlstate(exc) == NULL_CHARACTER


async def database_error(request: Request, exc: DBAPIError) -> JSONResponse:
    """A null character in what was sent is bad input (422), not a server error. Every other
    database error is raised again, so it stays a logged 500."""
    if has_null_character(exc):
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={"detail": "The request contains a null character (\\0), which isn't allowed."},
        )
    raise exc
