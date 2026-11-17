import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator

Label = Annotated[str, Field(min_length=1, max_length=255)]
Value = Annotated[str, Field(min_length=1, max_length=50)]  # text: "5,000+", "65%"
Key = Annotated[str, Field(max_length=50, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]


class SiteStatItem(BaseModel):
    """Public stat. source_note, last_verified_at and publishing fields stay internal."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    key: str | None = None
    label: str
    value: str
    note: str | None = None
    order: int


class SiteStatAdmin(SiteStatItem):
    """Stat as the admin sees it, drafts and internal fields included."""

    source_note: str | None
    last_verified_at: datetime | None
    status: str
    lock_version: int
    updated_at: datetime


class SiteStatCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    label: Label
    value: Value
    note: str | None = None
    key: Key | None = None  # e.g. "patient-rating", for stats used in fixed places
    source_note: str | None = None  # where the number comes from (internal)


class SiteStatUpdate(BaseModel):
    """Only the fields sent change. lock_version must match, so edits never overwrite others."""

    model_config = ConfigDict(str_strip_whitespace=True)

    lock_version: int
    label: Label | None = None
    value: Value | None = None
    note: str | None = None
    key: Key | None = None
    source_note: str | None = None

    @field_validator("label", "value")
    @classmethod
    def not_null(cls, v):
        # Runs only for fields that were sent: these columns can't be emptied
        if v is None:
            raise ValueError("cannot be null")
        return v


class SiteStatReorder(BaseModel):
    """Every live stat, in the new order."""

    ids: Annotated[list[uuid.UUID], Field(min_length=1, max_length=100)]

    @field_validator("ids")
    @classmethod
    def no_repeats(cls, v):
        if len(set(v)) != len(v):
            raise ValueError("ids must not repeat")
        return v
