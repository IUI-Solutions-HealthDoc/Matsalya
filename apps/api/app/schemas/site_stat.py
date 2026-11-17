import uuid

from pydantic import BaseModel, ConfigDict


class SiteStatItem(BaseModel):
    """Public stat. source_note, last_verified_at and publishing fields stay internal."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    key: str | None = None
    label: str
    value: str
    note: str | None = None
    order: int
