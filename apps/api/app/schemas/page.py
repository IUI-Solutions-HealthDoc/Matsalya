import uuid
from datetime import datetime
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Response schemas describe shape only. Length limits belong on the admin input
# schemas: a limit here would turn an over-long stored value into a public 500.


class GalleryImage(BaseModel):
    """One gallery photo. Public subset of Media: never exposes storage keys or uploader ids."""

    url: str
    alt_text: str | None = None
    width: int | None = None
    height: int | None = None
    caption: str | None = None


class PageRead(BaseModel):
    """A published static page (about, facility, privacy-policy, ...).

    Never includes pending_changes, lock_version, status or the legal reviewer's name.
    """

    model_config = ConfigDict(from_attributes=True)

    slug: str
    title: str
    body: dict[str, Any] | None = None  # Tiptap rich text JSON
    sections: list[Any] | None = None
    version: int
    is_legal: bool
    meta_title: str | None = None
    meta_description: str | None = None
    published_at: datetime | None = None
    updated_at: datetime
    gallery: list[GalleryImage] = Field(default_factory=list)  # in display order


# ------------------------------------------------------------------------------
# Admin
# ------------------------------------------------------------------------------

# Fields shown on the public page. Edits to a live page wait in pending_changes until it is
# published. The legal review fields are internal records, so they always save directly.
CONTENT_FIELDS = ("title", "body", "meta_title", "meta_description")
LEGAL_FIELDS = ("legal_reviewed_by", "legal_reviewed_at")

Title = Annotated[str, Field(min_length=1, max_length=255)]
MetaTitle = Annotated[str, Field(max_length=255)]
MetaDescription = Annotated[str, Field(max_length=500)]
ReviewerName = Annotated[str, Field(max_length=255)]


class PageAdminListItem(BaseModel):
    """A row in /admin/pages. The title includes unpublished edits (the admin's draft view)."""

    id: uuid.UUID
    slug: str
    title: str
    status: str  # draft | published
    has_pending_changes: bool  # a live page with edits not yet published
    is_legal: bool
    version: int  # legal pages: the live version enquiry consent points to
    updated_at: datetime


class PageAdmin(PageAdminListItem):
    """One page in the admin editor."""

    body: dict[str, Any] | None = None
    meta_title: str | None = None
    meta_description: str | None = None
    legal_reviewed_by: str | None = None
    legal_reviewed_at: datetime | None = None
    published_at: datetime | None = None
    lock_version: int


class PageUpdate(BaseModel):
    """Only the fields sent are changed. lock_version must match, or the save is refused.

    The slug can't change: each page's address is a route in the website's code.
    """

    model_config = ConfigDict(str_strip_whitespace=True)

    lock_version: int
    title: Title | None = None
    body: dict[str, Any] | None = None
    meta_title: MetaTitle | None = None
    meta_description: MetaDescription | None = None
    legal_reviewed_by: ReviewerName | None = None
    legal_reviewed_at: datetime | None = None

    @field_validator("title")
    @classmethod
    def not_null(cls, v):
        # Runs only when the title was sent: a page always has a title
        if v is None:
            raise ValueError("cannot be null")
        return v


class PagePublish(BaseModel):
    """lock_version must match, so a publish never goes out over someone else's newer save."""

    lock_version: int
