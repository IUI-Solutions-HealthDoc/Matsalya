"""Shared test helpers: inspecting queries sent to a mocked DB, faking logins and cache refreshes."""

import uuid

from app.core.auth import get_current_user
from app.main import app
from app.models.user import User
from app.services import revalidation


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


def record_refreshes(monkeypatch) -> list[list[str]]:
    """Records the cache tags each request sends to the website, instead of calling it."""
    calls: list[list[str]] = []

    async def record(tags):
        calls.append(list(tags))

    monkeypatch.setattr(revalidation, "revalidate", record)
    return calls
