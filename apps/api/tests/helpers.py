"""Shared test helpers: inspecting queries sent to a mocked DB, faking logins and cache refreshes."""

import uuid
from datetime import UTC, datetime

from app.core.auth import get_current_user
from app.core.security import create_access_token
from app.main import app
from app.models.media import Media
from app.models.user import User
from app.services import revalidation

IMAGE_ONLY = "Please choose an image from the media library."  # check_image's refusal


def library_file(kind: str = "image") -> Media:
    """A media library file: an image, or a PDF ("document")."""
    image = kind == "image"
    return Media(
        id=uuid.uuid4(),
        filename="clinic.jpg" if image else "price-list.pdf",
        url="https://cdn.example.com/uploads/clinic.jpg",
        key="uploads/clinic.jpg",
        kind=kind,
        alt_text="Clinic" if image else None,
        mime_type="image/jpeg" if image else "application/pdf",
        size=1024,
        width=1200 if image else None,
        height=800 if image else None,
        created_at=datetime.now(UTC),
    )


def has_condition(stmt, expected) -> bool:
    """True if `expected` is one of the WHERE conditions, in any order."""
    where = stmt.whereclause
    if where is None:
        return False
    conditions = getattr(where, "clauses", [where])
    return any(c.compare(expected) for c in conditions)


def log_in(role: str | None) -> None:
    """Fakes who is logged in (None = nobody); the real role check in require_admin still runs."""
    if role is None:
        app.dependency_overrides.pop(get_current_user, None)
    else:
        user = User(
            id=uuid.uuid4(),
            email=f"{role}@example.com",
            role=role,
            is_active=True,
            token_version=1,
        )
        app.dependency_overrides[get_current_user] = lambda: user


def access_token_for(user: User, **claims) -> str:
    """A real access token for `user` from a login session. Every token needs one ("sid"); a
    fake database whose db.scalar returns something treats that session as open."""
    return create_access_token(
        subject=str(user.id), claims={"tv": 1, "sid": str(uuid.uuid4()), **claims}
    )


def record_refreshes(monkeypatch) -> list[list[str]]:
    """Records the cache tags each request sends to the website, instead of calling it."""
    calls: list[list[str]] = []

    async def record(tags):
        calls.append(list(tags))

    monkeypatch.setattr(revalidation, "revalidate", record)
    return calls
