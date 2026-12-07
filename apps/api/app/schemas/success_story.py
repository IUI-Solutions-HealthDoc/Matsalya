import uuid
from datetime import date, datetime
from typing import Annotated, Any
from urllib.parse import urlparse

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import PaginatedDataEnvelope
from app.schemas.media import MediaRead
from app.schemas.treatment import TreatmentImage
from app.services.rich_text import RichTextDoc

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
    treatment: StoryTreatmentLink | None = None  # null when the treatment isn't live
    excerpt: str | None = None  # the story's opening words, set by the endpoint


class StoryList(PaginatedDataEnvelope[StoryListItem]):
    """GET /stories: one page of cards, plus the treatments visitors can filter by."""

    treatments: list[StoryTreatmentLink]


class StoryDetail(StoryListItem):
    """The full /success-stories/[slug] page. Never includes pending_changes or lock_version."""

    content: dict[str, Any] | None = None  # Tiptap rich text JSON
    video_url: str | None = None
    updated_at: datetime


# ------------------------------------------------------------------------------
# Admin
# ------------------------------------------------------------------------------

# Fields shown on the public page. Edits to a live story wait in pending_changes until
# it is published; the consent fields are internal records, so they always save directly.
CONTENT_FIELDS = (
    "title",
    "slug",
    "patient_names",
    "content",
    "treatment_id",
    "featured_media_id",
    "video_url",
    "is_featured",
)

VIDEO_HOSTS = {"youtube.com", "youtu.be", "vimeo.com", "player.vimeo.com"}


def _video_link(url: str) -> str:
    """Videos are YouTube or Vimeo embeds only (spec §9.3)."""
    parsed = urlparse(url)
    host = (parsed.hostname or "").removeprefix("www.").removeprefix("m.")
    if parsed.scheme not in ("http", "https") or host not in VIDEO_HOSTS:
        raise ValueError("must be a YouTube or Vimeo link")
    return url


# Input rules, shared by create and update so the two can't drift apart
Title = Annotated[str, Field(min_length=1, max_length=255)]
Slug = Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
PatientNames = Annotated[str, Field(max_length=255)]
VideoUrl = Annotated[str, Field(max_length=255), AfterValidator(_video_link)]
ConsentNote = Annotated[str, Field(max_length=2000)]


class StoryAdminListItem(BaseModel):
    """A row in /admin/stories. Values include unpublished edits (the admin's draft view)."""

    id: uuid.UUID
    slug: str
    title: str
    patient_names: str | None = None
    status: str  # draft | published
    has_pending_changes: bool  # a live story with edits not yet published
    is_featured: bool
    consent_obtained: bool
    updated_at: datetime


class StoryAdmin(StoryAdminListItem):
    """One story in the admin editor, with its internal consent record."""

    content: dict[str, Any] | None = None
    treatment_id: uuid.UUID | None = None
    featured_media_id: uuid.UUID | None = None
    featured_media: MediaRead | None = None
    video_url: str | None = None
    consent_date: date | None = None
    consent_note: str | None = None
    published_at: datetime | None = None
    lock_version: int
    created_at: datetime


class StoryCreate(BaseModel):
    """A new story, saved as a draft. The slug is made from the title when left out."""

    model_config = ConfigDict(str_strip_whitespace=True)

    title: Title
    slug: Slug | None = None
    patient_names: PatientNames | None = None
    content: RichTextDoc | None = None
    treatment_id: uuid.UUID | None = None
    featured_media_id: uuid.UUID | None = None
    video_url: VideoUrl | None = None
    is_featured: bool = False
    consent_obtained: bool = False
    consent_date: date | None = None
    consent_note: ConsentNote | None = None


class StoryUpdate(BaseModel):
    """Only the fields sent are changed. lock_version must match, or the save is refused."""

    model_config = ConfigDict(str_strip_whitespace=True)

    lock_version: int
    title: Title | None = None
    slug: Slug | None = None
    patient_names: PatientNames | None = None
    content: RichTextDoc | None = None
    treatment_id: uuid.UUID | None = None
    featured_media_id: uuid.UUID | None = None
    video_url: VideoUrl | None = None
    is_featured: bool | None = None
    consent_obtained: bool | None = None
    consent_date: date | None = None
    consent_note: ConsentNote | None = None

    @field_validator("title", "slug", "is_featured", "consent_obtained")
    @classmethod
    def not_null(cls, v):
        # Runs only for fields that were sent: these columns can't be emptied
        if v is None:
            raise ValueError("cannot be null")
        return v


class StoryPublish(BaseModel):
    """lock_version must match, so a publish never goes out over someone else's newer save."""

    lock_version: int
