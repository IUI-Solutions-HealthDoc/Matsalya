import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ConversionEventCreate(BaseModel):
    channel: str = Field(default="phone_call", max_length=50)
    source_page: str | None = Field(default=None, max_length=255)
    treatment_slug: str | None = Field(default=None, max_length=255)


class ConversionEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    channel: str
    source_page: str | None = None
    treatment_slug: str | None = None
    created_at: datetime
