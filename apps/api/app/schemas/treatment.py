import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Response schemas describe shape only. Length limits belong on the admin input
# schemas: a limit here would turn an over-long stored value into a public 500.


class WhoItsForItem(BaseModel):
    title: str
    text: str


class ProcessStep(BaseModel):
    """One step of the treatment timeline. Steps are shown in list order."""

    title: str
    description: str
    duration: str | None = None  # e.g. "10–12 days"


class TreatmentImage(BaseModel):
    """Public subset of Media: never exposes storage keys or uploader ids."""

    model_config = ConfigDict(from_attributes=True)

    url: str
    alt_text: str | None = None
    width: int | None = None
    height: int | None = None


class TreatmentListItem(BaseModel):
    """A treatment card on the /treatments hub and the homepage."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    short_description: str | None = None
    featured_media: TreatmentImage | None = None
    order: int


class TreatmentDetail(TreatmentListItem):
    """The full /treatments/[slug] page. Never includes pending_changes or lock_version."""

    who_its_for: list[WhoItsForItem] = Field(default_factory=list)
    process_steps: list[ProcessStep] = Field(default_factory=list)
    body: dict[str, Any] | None = None  # Tiptap rich text JSON
    meta_title: str | None = None
    meta_description: str | None = None
    published_at: datetime | None = None
    updated_at: datetime

    @field_validator("who_its_for", "process_steps", mode="before")
    @classmethod
    def none_to_empty_list(cls, v: Any) -> Any:
        # The JSONB columns are nullable; the page treats "not filled in" as no items
        return [] if v is None else v
