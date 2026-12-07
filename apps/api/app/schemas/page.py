import uuid
from datetime import datetime
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.media import MediaRead
from app.services.rich_text import RichTextDoc

# Response schemas describe shape only. Length limits belong on the admin input
# schemas: a limit here would turn an over-long stored value into a public 500.


class GalleryImage(BaseModel):
    """One gallery photo. Public subset of Media: never exposes storage keys or uploader ids."""

    url: str
    alt_text: str | None = None
    width: int | None = None
    height: int | None = None
    caption: str | None = None


class PageStep(BaseModel):
    """One "How it works" step."""

    title: str
    description: str


class PageSections(BaseModel):
    """Extra parts of a page, each under its own name. Only the Second Opinion page has
    any so far: its "How it works" steps."""

    steps: list[PageStep] = Field(default_factory=list)


class PageRead(BaseModel):
    """A published static page (about, facility, privacy-policy, ...).

    Never includes pending_changes, lock_version, status or the legal reviewer's name.
    """

    model_config = ConfigDict(from_attributes=True)

    slug: str
    title: str
    body: dict[str, Any] | None = None  # Tiptap rich text JSON
    sections: PageSections | None = None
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
CONTENT_FIELDS = ("title", "body", "sections", "meta_title", "meta_description")
LEGAL_FIELDS = ("legal_reviewed_by", "legal_reviewed_at")

Title = Annotated[str, Field(min_length=1, max_length=255)]
MetaTitle = Annotated[str, Field(max_length=255)]
MetaDescription = Annotated[str, Field(max_length=500)]
ReviewerName = Annotated[str, Field(max_length=255)]
Caption = Annotated[str, Field(max_length=500)]
MAX_GALLERY_PHOTOS = 50
MAX_STEPS = 6


class PageStepIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: Annotated[str, Field(min_length=1, max_length=200)]
    description: Annotated[str, Field(min_length=1, max_length=1000)]


class PageSectionsIn(BaseModel):
    """The whole set of steps, in order. [] removes them all."""

    steps: list[PageStepIn] = Field(default_factory=list, max_length=MAX_STEPS)


class GalleryEntry(BaseModel):
    """One photo in a saved gallery: a library image and its caption. The list order is the
    display order."""

    model_config = ConfigDict(str_strip_whitespace=True)

    media_id: uuid.UUID
    caption: Caption | None = None


class GalleryItemAdmin(BaseModel):
    """One gallery photo in the admin editor, with its image."""

    media: MediaRead
    caption: str | None = None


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
    sections: PageSections | None = None  # includes unpublished edits
    meta_title: str | None = None
    meta_description: str | None = None
    legal_reviewed_by: str | None = None
    legal_reviewed_at: datetime | None = None
    published_at: datetime | None = None
    lock_version: int
    # About and Facility only; includes unpublished edits. Empty for the other pages.
    gallery: list[GalleryItemAdmin] = Field(default_factory=list)


class PageUpdate(BaseModel):
    """Only the fields sent are changed. lock_version must match, or the save is refused.

    The slug can't change: each page's address is a route in the website's code.
    """

    model_config = ConfigDict(str_strip_whitespace=True)

    lock_version: int
    title: Title | None = None
    body: RichTextDoc | None = None
    sections: PageSectionsIn | None = None  # Second Opinion only
    meta_title: MetaTitle | None = None
    meta_description: MetaDescription | None = None
    legal_reviewed_by: ReviewerName | None = None
    legal_reviewed_at: datetime | None = None
    # The whole gallery in display order (About and Facility only). [] removes every photo.
    gallery: list[GalleryEntry] | None = Field(default=None, max_length=MAX_GALLERY_PHOTOS)

    @field_validator("title", "sections", "gallery")
    @classmethod
    def not_null(cls, v):
        # Runs only when the field was sent: a page always has a title, and [] empties a gallery
        if v is None:
            raise ValueError("cannot be null")
        return v

    @field_validator("gallery")
    @classmethod
    def no_repeats(cls, v):
        ids = [entry.media_id for entry in v]
        if len(ids) != len(set(ids)):
            raise ValueError("a photo can only be in the gallery once")
        return v


class PagePublish(BaseModel):
    """lock_version must match, so a publish never goes out over someone else's newer save."""

    lock_version: int
