import uuid
from typing import Annotated

from fastapi import Cookie, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.permissions import permissions_for
from app.core.security import decode_access_token
from app.models.user import User


def extract_bearer_token(
    authorization: Annotated[str | None, Header()] = None,
    access_token_cookie: Annotated[str | None, Cookie(alias="access_token")] = None,
) -> str | None:
    """
    Extract access token prioritizing cookie, falling back to Authorization Bearer header.
    """
    if access_token_cookie:
        return access_token_cookie

    if authorization and authorization.lower().startswith("bearer "):
        return authorization.split(" ", 1)[1].strip()

    return None


async def get_current_user(
    db: Annotated[AsyncSession, Depends(get_db)],
    token: Annotated[str | None, Depends(extract_bearer_token)],
) -> User:
    """
    Validate JWT access token and return the active User record.
    Raises HTTP 401 if token is missing, expired, or invalid.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if not token:
        raise credentials_exception

    payload = decode_access_token(token)
    if not payload:
        raise credentials_exception

    user_id_str: str | None = payload.get("sub")
    if not user_id_str:
        raise credentials_exception

    try:
        user_id = uuid.UUID(user_id_str)
    except (ValueError, TypeError):
        raise credentials_exception

    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise credentials_exception

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is deactivated",
        )

    # Validate token version to reject tokens issued before a password change or session revocation
    user_tv = getattr(user, "token_version", None)
    token_tv = payload.get("tv")
    if token_tv is not None and user_tv is not None and token_tv != user_tv:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been revoked; please log in again",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def require_permission(permission: str):
    """A dependency that lets through only users whose role holds `permission` (else 403).

    The role is read from the database on every request (get_current_user), never from
    the login token, so a role change applies from the person's next request.
    """

    async def check(current_user: Annotated[User, Depends(get_current_user)]) -> User:
        if permission not in permissions_for(current_user.role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have access to this",
            )
        return current_user

    check.permission = permission  # lets the route safety-net test see which key a route needs
    return check
