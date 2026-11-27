from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import utc_now
from app.models.refresh_token import RefreshToken
from app.models.user import User


async def end_all_sessions(db: AsyncSession, user: User) -> None:
    """Logs the person out everywhere (once committed): their access tokens stop working on the
    next request (token_version no longer matches) and no refresh token can renew them."""
    user.token_version = (user.token_version or 1) + 1
    await db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=utc_now())
    )
