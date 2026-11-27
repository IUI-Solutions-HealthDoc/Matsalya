import secrets
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.core.security import get_password_hash
from app.models.user import User
from app.schemas.auth import UserRead
from app.schemas.common import DataEnvelope
from app.schemas.user_admin import UserCreate, UserUpdate, UserWithPassword
from app.services.sessions import end_all_sessions

can_manage_users = require_permission(permissions.USERS)
router = APIRouter(dependencies=[Depends(can_manage_users)])  # Admin only, every route

DB = Annotated[AsyncSession, Depends(get_db)]
Me = Annotated[User, Depends(can_manage_users)]
EMAIL_TAKEN = "This email is already used by another user"


def _temporary_password() -> str:
    return secrets.token_urlsafe(12)  # 16 random letters, digits, "-" and "_"


async def _get_user(db: AsyncSession, user_id: uuid.UUID) -> User:
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


async def _check_email_free(db: AsyncSession, email: str, user_id: uuid.UUID | None = None):
    stmt = select(User.id).where(func.lower(User.email) == email)
    if user_id is not None:
        stmt = stmt.where(User.id != user_id)
    if await db.scalar(stmt) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=EMAIL_TAKEN)


async def _keep_an_admin(db: AsyncSession, user: User) -> None:
    """Refuse (409) demoting or deactivating the last active Admin. Admins saving at the same
    moment wait in line on this lock, so two can't each demote the other."""
    await db.execute(select(func.pg_advisory_xact_lock(func.hashtext("users:admins"))))
    others = await db.scalar(
        select(func.count())
        .select_from(User)
        .where(User.role == "admin", User.is_active.is_(True), User.id != user.id)
    )
    if not others:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="There must always be at least one active Admin",
        )


async def _save(db: AsyncSession, user: User) -> None:
    try:
        await db.commit()
    except IntegrityError:  # the same email saved at the same moment
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=EMAIL_TAKEN) from None
    await db.refresh(user)


def _with_password(user: User, password: str) -> dict:
    return {
        "data": UserWithPassword(user=UserRead.model_validate(user), temporary_password=password)
    }


@router.get("", response_model=DataEnvelope[list[UserRead]], summary="List staff users (Admin)")
async def list_users(db: DB):
    return {"data": (await db.execute(select(User).order_by(User.created_at))).scalars().all()}


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=DataEnvelope[UserWithPassword],
    summary="Add a staff user (Admin)",
    description="Returns a temporary password once; they must change it when they first log in.",
)
async def create_user(user_in: UserCreate, db: DB):
    email = user_in.email.lower()
    await _check_email_free(db, email)
    password = _temporary_password()
    user = User(
        email=email,
        full_name=user_in.full_name,
        role=user_in.role,
        hashed_password=get_password_hash(password),
        is_active=True,
        token_version=1,
        must_change_password=True,
    )
    db.add(user)
    await _save(db, user)
    return _with_password(user, password)


@router.patch(
    "/{user_id}",
    response_model=DataEnvelope[UserRead],
    summary="Edit, deactivate or reactivate a staff user (Admin)",
    description="A role change or deactivation logs them out everywhere at once.",
)
async def update_user(user_id: uuid.UUID, user_in: UserUpdate, db: DB, me: Me):
    user = await _get_user(db, user_id)
    changes = user_in.model_dump(exclude_none=True)
    if "email" in changes:
        changes["email"] = changes["email"].lower()
        await _check_email_free(db, changes["email"], user.id)

    role_changes = changes.get("role", user.role) != user.role
    deactivates = user.is_active and changes.get("is_active") is False
    if role_changes or deactivates:
        if user.id == me.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You can't change your own role or deactivate yourself",
            )
        if user.role == "admin" and user.is_active:
            await _keep_an_admin(db, user)

    for field, value in changes.items():
        setattr(user, field, value)
    if role_changes or deactivates:
        await end_all_sessions(db, user)  # they start again with the right menu, or not at all
    await _save(db, user)
    return {"data": user}


@router.post(
    "/{user_id}/reset-password",
    response_model=DataEnvelope[UserWithPassword],
    summary="Give a staff user a new temporary password (Admin)",
    description="Logs them out everywhere; they must change it when they next log in.",
)
async def reset_password(user_id: uuid.UUID, db: DB, me: Me):
    user = await _get_user(db, user_id)
    if user.id == me.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="To change your own password, use Change password",
        )
    password = _temporary_password()
    user.hashed_password = get_password_hash(password)
    user.must_change_password = True
    await end_all_sessions(db, user)
    await _save(db, user)
    return _with_password(user, password)


@router.post(
    "/{user_id}/logout-everywhere",
    response_model=DataEnvelope[UserRead],
    summary="Log a staff user out on every device (Admin)",
)
async def log_out_everywhere(user_id: uuid.UUID, db: DB):
    user = await _get_user(db, user_id)
    await end_all_sessions(db, user)
    await _save(db, user)
    return {"data": user}
