import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MediaBase(BaseModel):
    alt_text: str | None = Field(default=None, max_length=500)


class MediaCreate(MediaBase):
    pass


class MediaRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filename: str
    url: str
    key: str
    kind: str  # 'image' | 'document'
    alt_text: str | None = None
    mime_type: str
    size: int
    width: int | None = None
    height: int | None = None
    uploaded_by: uuid.UUID | None = None
    created_at: datetime
    reference_count: int = 0


class MediaAttachmentBase(BaseModel):
    entity_type: str = Field(max_length=50)
    entity_id: uuid.UUID
    category: str = Field(default="gallery", max_length=50)
    caption: str | None = Field(default=None, max_length=500)
    order: int = Field(default=0, ge=0)


class MediaAttachmentCreate(MediaAttachmentBase):
    media_id: uuid.UUID


class MediaAttachmentRead(MediaAttachmentBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    media_id: uuid.UUID
    media: MediaRead | None = None
