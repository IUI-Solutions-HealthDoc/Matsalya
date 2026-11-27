from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.permissions import ROLE_PERMISSIONS
from app.schemas.auth import UserRead


def _known_role(role: str | None) -> str | None:
    if role is not None and role not in ROLE_PERMISSIONS:
        raise ValueError(f"Role must be one of: {', '.join(ROLE_PERMISSIONS)}")
    return role


class UserCreate(BaseModel):
    """A new staff member; the system makes their temporary password."""

    model_config = ConfigDict(str_strip_whitespace=True)

    email: EmailStr = Field(max_length=255)
    full_name: str = Field(min_length=1, max_length=255)
    role: str

    _role = field_validator("role")(_known_role)


class UserUpdate(BaseModel):
    """Change any of these; leave out what stays the same."""

    model_config = ConfigDict(str_strip_whitespace=True)

    email: EmailStr | None = Field(default=None, max_length=255)
    full_name: str | None = Field(default=None, min_length=1, max_length=255)
    role: str | None = None
    is_active: bool | None = None

    _role = field_validator("role")(_known_role)


class UserWithPassword(BaseModel):
    """Sent once, after adding a user or resetting their password, so the Admin can pass it on.
    Only its hash is saved; it is never shown again."""

    user: UserRead
    temporary_password: str
