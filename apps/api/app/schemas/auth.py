from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field

from app.core.permissions import permissions_for


class LoginRequest(BaseModel):
    """Admin staff login payload."""

    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class UserRead(BaseModel):
    """Publicly safe user representation."""

    id: UUID
    email: EmailStr
    full_name: str | None = None
    role: str
    is_active: bool = True
    must_change_password: bool = False
    last_login_at: datetime | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def permissions(self) -> list[str]:
        """The role's keys, so the admin panel can hide what this person can't use."""
        return sorted(permissions_for(self.role))


class TokenResponse(BaseModel):
    """A login or renewal reply. The tokens travel only in httpOnly cookies, never in this body,
    where any script on the page could read and copy them."""

    expires_in: int = 900
    user: UserRead


class RefreshTokenRequest(BaseModel):
    """Optional payload for clients unable to use httpOnly cookies."""

    refresh_token: str | None = None


class ChangePasswordRequest(BaseModel):
    """Self-service password change payload for authenticated staff."""

    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class OwnProfileUpdate(BaseModel):
    """What staff may change about themselves on My account; email and role are the Admin's."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    full_name: str = Field(min_length=1, max_length=255)


class AuthMessage(BaseModel):
    """Generic status response message."""

    message: str
