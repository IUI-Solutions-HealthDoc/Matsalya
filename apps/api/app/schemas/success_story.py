import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.schemas.treatment import TreatmentImage

# Public schemas never list consent_obtained, consent_date or consent_note: those are
# the hospital's internal record, so leaving them out means they can never be sent.


class StoryTreatmentLink(BaseModel):
    """The treatment a story is about, for a "Read about IVF" link."""

    model_config = ConfigDict(from_attributes=True)

    slug: str
    title: str


class StoryListItem(BaseModel):
    """A story card on /success-stories and the homepage."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    patient_names: str | None = None
    featured_media: TreatmentImage | None = None
    is_featured: bool
    published_at: datetime | None = None


class StoryDetail(StoryListItem):
    """The full /success-stories/[slug] page. Never includes pending_changes or lock_version."""

    content: dict[str, Any] | None = None  # Tiptap rich text JSON
    video_url: str | None = None
    treatment: StoryTreatmentLink | None = None
    updated_at: datetime
