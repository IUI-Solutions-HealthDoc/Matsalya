import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, computed_field

from app.schemas.media import MediaRead


class BlogPostBase(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    slug: str | None = Field(default=None, max_length=255)
    excerpt: str | None = None
    content: dict[str, Any] | None = None
    cover_media_id: uuid.UUID | None = None
    category: str = Field(default="ivf_basics", max_length=100)
    author_name: str | None = Field(default=None, max_length=255)
    meta_title: str | None = Field(default=None, max_length=255)
    meta_description: str | None = None


class BlogPostCreate(BlogPostBase):
    status: str = Field(default="draft", max_length=20)


class BlogPostUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=255)
    slug: str | None = Field(default=None, max_length=255)
    excerpt: str | None = None
    content: dict[str, Any] | None = None
    cover_media_id: uuid.UUID | None = None
    category: str | None = Field(default=None, max_length=100)
    author_name: str | None = Field(default=None, max_length=255)
    meta_title: str | None = Field(default=None, max_length=255)
    meta_description: str | None = None
    status: str | None = Field(default=None, max_length=20)
    published_at: datetime | None = None
    pending_changes: dict[str, Any] | None = None
    lock_version: int | None = None


class BlogPostRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    excerpt: str | None = None
    content: dict[str, Any] | None = None
    cover_media_id: uuid.UUID | None = None
    cover_media: MediaRead | None = None
    category: str
    author_name: str | None = None
    meta_title: str | None = None
    meta_description: str | None = None
    status: str
    published_at: datetime | None = None
    pending_changes: dict[str, Any] | None = None
    lock_version: int
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def display_author(self) -> str:
        if self.author_name and self.author_name.strip():
            return self.author_name.strip()
        return "Clinic medical team"
