from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_ready_user
from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import enforce_rate_limit, get_client_ip
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    get_password_hash,
    hash_token,
    verify_password,
)
from app.models.base import utc_now
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.schemas.auth import (
    AuthMessage,
    ChangePasswordRequest,
    LoginRequest,
    OwnProfileUpdate,
    RefreshTokenRequest,
    TokenResponse,
    UserRead,
)
from app.schemas.common import DataEnvelope
from app.services.sessions import end_all_sessions

router = APIRouter()


def _set_auth_cookies(
    response: Response,
    access_token: str,
    refresh_token: str,
) -> None:
    """Helper to set secure httpOnly cookies for access and refresh tokens."""
    cookie_domain = settings.COOKIE_DOMAIN if settings.COOKIE_DOMAIN else None

    response.set_cookie(
        key="access_token",
        value=access_token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        samesite="lax",
        secure=settings.COOKIE_SECURE,
        domain=cookie_domain,
        path="/",
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        max_age=settings.REFRESH_TOKEN_EXPIRE_HOURS * 3600,
        httponly=True,
        samesite="lax",
        secure=settings.COOKIE_SECURE,
        domain=cookie_domain,
        path="/",
    )


def _clear_auth_cookies(response: Response) -> None:
    """Helper to clear access and refresh cookies."""
    cookie_domain = settings.COOKIE_DOMAIN if settings.COOKIE_DOMAIN else None
    response.delete_cookie(key="access_token", path="/", domain=cookie_domain)
    response.delete_cookie(key="refresh_token", path="/", domain=cookie_domain)


@router.post(
    "/login",
    response_model=DataEnvelope[TokenResponse],
    summary="Hospital staff login",
    description="Authenticate staff credentials and issue dual access and refresh tokens via httpOnly cookies.",
)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> DataEnvelope[TokenResponse]:
    # 1. Enforce brute-force rate limit (5 attempts per 5 minutes per IP)
    client_ip = get_client_ip(request)
    await enforce_rate_limit(
        db=db,
        key=f"login:{client_ip}",
        limit=5,
        window_seconds=300,
    )

    # 2. Look up user by lowercase email; allow 'admin' shorthand for default administrator
    raw_email = payload.email.strip().lower()
    lookup_email = "admin@matsalya.com" if raw_email == "admin" else raw_email

    stmt = select(User).where(func.lower(User.email) == lookup_email)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is deactivated",
        )

    now = utc_now()
    user.last_login_at = now

    # Issue tokens
    access_token = create_access_token(
        subject=str(user.id),
        claims={
            "email": user.email,
            "full_name": user.full_name,
            "tv": getattr(user, "token_version", 1),
        },
    )
    raw_refresh_token = generate_refresh_token()
    token_hashed = hash_token(raw_refresh_token)

    # User Agent and IP tracking
    user_agent = request.headers.get("user-agent")
    if user_agent and len(user_agent) > 255:
        user_agent = user_agent[:255]
    client_ip = request.client.host if request.client else None

    refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=token_hashed,
        expires_at=now + timedelta(hours=settings.REFRESH_TOKEN_EXPIRE_HOURS),
        session_started_at=now,
        last_used_at=now,
        user_agent=user_agent,
        ip_address=client_ip,
    )
    db.add(refresh_record)
    await db.commit()
    await db.refresh(user)

    _set_auth_cookies(response, access_token, raw_refresh_token)

    return DataEnvelope(
        data=TokenResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserRead.model_validate(user),
        )
    )


@router.post(
    "/refresh",
    response_model=DataEnvelope[TokenResponse],
    summary="Rotate refresh token and issue new access token",
    description="Validates active refresh token, enforces idle and max session limits, and rotates token.",
)
async def refresh_session(
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    payload: RefreshTokenRequest | None = None,
    refresh_token_cookie: Annotated[str | None, Cookie(alias="refresh_token")] = None,
) -> DataEnvelope[TokenResponse]:
    raw_token = (
        payload.refresh_token if payload and payload.refresh_token else None
    ) or refresh_token_cookie

    if not raw_token:
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )

    token_hashed = hash_token(raw_token)
    stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hashed)
    result = await db.execute(stmt)
    token_record = result.scalar_one_or_none()

    if not token_record:
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    now = utc_now()

    # Reuse Detection: If presented token was already revoked, check rotation grace window
    if token_record.revoked_at is not None:
        grace_period = timedelta(seconds=30)
        # If token was rotated less than 30s ago, handle concurrent in-flight requests gracefully
        if token_record.replaced_by_id and (now - token_record.revoked_at) <= grace_period:
            replacement = (
                await db.execute(
                    select(RefreshToken).where(RefreshToken.id == token_record.replaced_by_id)
                )
            ).scalar_one_or_none()

            if replacement and replacement.revoked_at is None and replacement.expires_at > now:
                user_stmt = select(User).where(User.id == token_record.user_id)
                user = (await db.execute(user_stmt)).scalar_one_or_none()
                if user and user.is_active:
                    new_access_token = create_access_token(
                        subject=str(user.id),
                        claims={
                            "email": user.email,
                            "full_name": user.full_name,
                            "tv": getattr(user, "token_version", 1),
                        },
                    )
                    cookie_domain = settings.COOKIE_DOMAIN if settings.COOKIE_DOMAIN else None
                    response.set_cookie(
                        key="access_token",
                        value=new_access_token,
                        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                        httponly=True,
                        samesite="lax",
                        secure=settings.COOKIE_SECURE,
                        domain=cookie_domain,
                        path="/",
                    )
                    return DataEnvelope(
                        data=TokenResponse(
                            access_token=new_access_token,
                            token_type="bearer",
                            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                            user=UserRead.model_validate(user),
                        )
                    )

        # Suspicious reuse outside grace window: revoke all active sessions for this user!
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == token_record.user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        await db.commit()
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token already revoked; suspicious reuse detected",
        )

    # Expiry Check
    if token_record.expires_at <= now:
        token_record.revoked_at = now
        await db.commit()
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has expired",
        )

    # Idle Timeout Check (30 minutes)
    idle_cutoff = token_record.last_used_at + timedelta(
        minutes=settings.IDLE_SESSION_TIMEOUT_MINUTES
    )
    if now > idle_cutoff:
        token_record.revoked_at = now
        await db.commit()
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired due to inactivity",
        )

    # Absolute Session Limit Check (8 hours from initial session_started_at)
    session_max_cutoff = token_record.session_started_at + timedelta(
        hours=settings.REFRESH_TOKEN_EXPIRE_HOURS
    )
    if now > session_max_cutoff:
        token_record.revoked_at = now
        await db.commit()
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Maximum session duration reached, please log in again",
        )

    # Fetch User
    user_stmt = select(User).where(User.id == token_record.user_id)
    user_result = await db.execute(user_stmt)
    user = user_result.scalar_one_or_none()

    if not user or not user.is_active:
        token_record.revoked_at = now
        await db.commit()
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive or not found",
        )

    # Rotate Token: Mark old token revoked and link to new token
    new_raw_token = generate_refresh_token()
    new_token_hashed = hash_token(new_raw_token)

    user_agent = request.headers.get("user-agent")
    if user_agent and len(user_agent) > 255:
        user_agent = user_agent[:255]
    client_ip = request.client.host if request.client else None

    new_refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=new_token_hashed,
        expires_at=token_record.expires_at,  # maintain overall session cap
        session_started_at=token_record.session_started_at,  # carry session start forward
        last_used_at=now,
        user_agent=user_agent,
        ip_address=client_ip,
    )
    db.add(new_refresh_record)
    await db.flush()

    token_record.revoked_at = now
    token_record.replaced_by_id = new_refresh_record.id
    await db.commit()
    await db.refresh(user)

    # Issue new access token
    new_access_token = create_access_token(
        subject=str(user.id),
        claims={
            "email": user.email,
            "full_name": user.full_name,
            "tv": getattr(user, "token_version", 1),
        },
    )

    _set_auth_cookies(response, new_access_token, new_raw_token)

    return DataEnvelope(
        data=TokenResponse(
            access_token=new_access_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserRead.model_validate(user),
        )
    )


@router.post(
    "/logout",
    response_model=DataEnvelope[AuthMessage],
    summary="Log out active session",
    description="Revokes current refresh token and clears auth cookies.",
)
async def logout(
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    payload: RefreshTokenRequest | None = None,
    refresh_token_cookie: Annotated[str | None, Cookie(alias="refresh_token")] = None,
) -> DataEnvelope[AuthMessage]:
    raw_token = (
        payload.refresh_token if payload and payload.refresh_token else None
    ) or refresh_token_cookie

    if raw_token:
        token_hashed = hash_token(raw_token)
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hashed)
        result = await db.execute(stmt)
        token_record = result.scalar_one_or_none()
        if token_record and token_record.revoked_at is None:
            token_record.revoked_at = utc_now()
            await db.commit()

    _clear_auth_cookies(response)

    return DataEnvelope(data=AuthMessage(message="Successfully logged out"))


@router.get(
    "/me",
    response_model=DataEnvelope[UserRead],
    summary="Get current user profile",
    description="Returns authenticated user details for the active session.",
)
async def get_me(
    current_user: Annotated[User, Depends(get_current_user)],
) -> DataEnvelope[UserRead]:
    return DataEnvelope(data=UserRead.model_validate(current_user))


@router.patch(
    "/me",
    response_model=DataEnvelope[UserRead],
    summary="Update your own name",
    description="Staff change their own name on My account. Email and role are changed by an Admin.",
)
async def update_me(
    payload: OwnProfileUpdate,
    current_user: Annotated[User, Depends(get_ready_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> DataEnvelope[UserRead]:
    current_user.full_name = payload.full_name
    await db.commit()
    await db.refresh(current_user)
    return DataEnvelope(data=UserRead.model_validate(current_user))


@router.post(
    "/logout-everywhere",
    response_model=DataEnvelope[AuthMessage],
    summary="Log yourself out everywhere",
    description="Ends all your logins on every device, including this one.",
)
async def logout_everywhere(
    response: Response,
    current_user: Annotated[User, Depends(get_ready_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> DataEnvelope[AuthMessage]:
    await end_all_sessions(db, current_user)
    await db.commit()
    _clear_auth_cookies(response)
    return DataEnvelope(data=AuthMessage(message="Logged out on every device"))


@router.post(
    "/change-password",
    response_model=DataEnvelope[AuthMessage],
    summary="Change account password",
    description="Allows authenticated admin staff to update their password. Revokes other active sessions.",
)
async def change_password(
    payload: ChangePasswordRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    response: Response,
    request: Request,
) -> DataEnvelope[AuthMessage]:
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    if payload.new_password == payload.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password cannot be identical to current password",
        )

    current_user.hashed_password = get_password_hash(payload.new_password)
    current_user.must_change_password = False  # a temporary password is now replaced
    await end_all_sessions(db, current_user)

    # Issue a fresh active refresh token and access token for the current session
    now = utc_now()
    new_raw_token = generate_refresh_token()
    new_token_hashed = hash_token(new_raw_token)

    user_agent = request.headers.get("user-agent")
    if user_agent and len(user_agent) > 255:
        user_agent = user_agent[:255]
    client_ip = request.client.host if request.client else None

    new_refresh_record = RefreshToken(
        user_id=current_user.id,
        token_hash=new_token_hashed,
        expires_at=now + timedelta(hours=settings.REFRESH_TOKEN_EXPIRE_HOURS),
        session_started_at=now,
        last_used_at=now,
        user_agent=user_agent,
        ip_address=client_ip,
    )
    db.add(new_refresh_record)
    await db.commit()
    await db.refresh(current_user)

    new_access_token = create_access_token(
        subject=str(current_user.id),
        claims={
            "email": current_user.email,
            "full_name": current_user.full_name,
            "tv": current_user.token_version,
        },
    )
    _set_auth_cookies(response, new_access_token, new_raw_token)

    return DataEnvelope(
        data=AuthMessage(
            message="Password changed successfully. Other active sessions have been revoked."
        )
    )
