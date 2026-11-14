from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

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
