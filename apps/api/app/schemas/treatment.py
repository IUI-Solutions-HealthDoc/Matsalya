import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.media import MediaRead
from app.services.rich_text import RichTextDoc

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
    category: str | None = None  # women | men | advanced: its tab on the Treatments page
    featured_media: TreatmentImage | None = None
    order: int
    updated_at: datetime  # the sitemap's lastModified


class TreatmentDetail(TreatmentListItem):
    """The full /treatments/[slug] page. Never includes pending_changes or lock_version."""

    who_its_for: list[WhoItsForItem] = Field(default_factory=list)
    process_steps: list[ProcessStep] = Field(default_factory=list)
    body: dict[str, Any] | None = None  # Tiptap rich text JSON
    meta_title: str | None = None
    meta_description: str | None = None
    published_at: datetime | None = None

    @field_validator("who_its_for", "process_steps", mode="before")
    @classmethod
    def none_to_empty_list(cls, v: Any) -> Any:
        # The JSONB columns are nullable; the page treats "not filled in" as no items
        return [] if v is None else v


# ------------------------------------------------------------------------------
# Admin. Every field below is shown on the public page, so edits to a live treatment
# wait in pending_changes until it is published.
# ------------------------------------------------------------------------------

CONTENT_FIELDS = (
    "title",
    "slug",
    "short_description",
    "category",
    "featured_media_id",
    "who_its_for",
    "process_steps",
    "body",
    "meta_title",
    "meta_description",
)

# Input rules, shared by create and update so the two can't drift apart
Title = Annotated[str, Field(min_length=1, max_length=255)]
Slug = Annotated[str, Field(min_length=1, max_length=255, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
ShortText = Annotated[str, Field(max_length=500)]
MetaTitle = Annotated[str, Field(max_length=255)]
Category = Literal["women", "men", "advanced"]
WhoItsForList = Annotated[list[WhoItsForItem], Field(max_length=20)]
StepList = Annotated[list[ProcessStep], Field(max_length=20)]


class TreatmentAdminListItem(BaseModel):
    """A row in /admin/treatments. Values include unpublished edits (the admin's draft view)."""

    id: uuid.UUID
    slug: str
    title: str
    status: str  # draft | published
    has_pending_changes: bool  # a live treatment with edits not yet published
    category: str | None = None  # women | men | advanced; empty = no group yet (can't be published)
    order: int
    updated_at: datetime


class TreatmentAdmin(TreatmentAdminListItem):
    """One treatment in the admin editor."""

    short_description: str | None = None
    featured_media_id: uuid.UUID | None = None
    featured_media: MediaRead | None = None
    who_its_for: list[WhoItsForItem] = Field(default_factory=list)
    process_steps: list[ProcessStep] = Field(default_factory=list)
    body: dict[str, Any] | None = None
    meta_title: str | None = None
    meta_description: str | None = None
    published_at: datetime | None = None
    lock_version: int


class TreatmentCreate(BaseModel):
    """A new treatment, saved as a draft. The slug is made from the title when left out."""

    model_config = ConfigDict(str_strip_whitespace=True)

    title: Title
    slug: Slug | None = None
    short_description: ShortText | None = None
    category: Category | None = None
    featured_media_id: uuid.UUID | None = None
    who_its_for: WhoItsForList = []
    process_steps: StepList = []
    body: RichTextDoc | None = None
    meta_title: MetaTitle | None = None
    meta_description: ShortText | None = None


class TreatmentUpdate(BaseModel):
    """Only the fields sent are changed. lock_version must match, or the save is refused."""

    model_config = ConfigDict(str_strip_whitespace=True)

    lock_version: int
    title: Title | None = None
    slug: Slug | None = None
    short_description: ShortText | None = None
    category: Category | None = None  # null clears it
    featured_media_id: uuid.UUID | None = None
    who_its_for: WhoItsForList | None = None
    process_steps: StepList | None = None
    body: RichTextDoc | None = None
    meta_title: MetaTitle | None = None
    meta_description: ShortText | None = None

    @field_validator("title", "slug", "who_its_for", "process_steps")
    @classmethod
    def not_null(cls, v):
        # Runs only for fields that were sent: these can't be emptied with null
        if v is None:
            raise ValueError("cannot be null")
        return v


class TreatmentPublish(BaseModel):
    """lock_version must match, so a publish never goes out over someone else's newer save."""

    lock_version: int


class TreatmentReorder(BaseModel):
    """Every live treatment, in the new hub order."""

    ids: Annotated[list[uuid.UUID], Field(min_length=1, max_length=100)]

    @field_validator("ids")
    @classmethod
    def no_repeats(cls, v):
        if len(set(v)) != len(v):
            raise ValueError("ids must not repeat")
        return v
