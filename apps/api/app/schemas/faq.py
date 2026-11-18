import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Input rules, shared by create and update so the two can't drift apart
Question = Annotated[str, Field(min_length=1, max_length=500)]
Answer = Annotated[str, Field(min_length=1, max_length=5000)]
# Open-ended list (general, process, ...): check the format, not a fixed set
Category = Annotated[str, Field(max_length=50, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
# The pages an FAQ can be shown on besides treatment pages (FAQPlacement.STANDALONE_PAGES)
StandalonePage = Literal["faqs", "second-opinion"]


class FAQBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    question: str
    answer: str
    category: str


class FAQItem(FAQBase):
    """Public FAQ on one page. Never includes status, its other pages or deleted_at."""

    order: int  # its position on this page
    in_schema: bool  # include in this page's FAQPage JSON-LD (one page per FAQ)


class FAQPlacementRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    page: str  # "faqs", "second-opinion" or "treatment"
    treatment_id: uuid.UUID | None  # set only when page is "treatment"
    order: int


class FAQAdmin(FAQBase):
    """FAQ as the admin sees it, drafts included, with every page it's shown on."""

    placements: list[FAQPlacementRead]
    status: str
    created_at: datetime
    updated_at: datetime


class FAQCreate(BaseModel):
    """At least one page: the FAQs page, the Second Opinion page and/or treatment pages."""

    model_config = ConfigDict(str_strip_whitespace=True)

    question: Question
    answer: Answer
    category: Category = "general"
    on_faqs_page: bool = False
    on_second_opinion_page: bool = False
    treatment_ids: list[uuid.UUID] = []


class FAQUpdate(BaseModel):
    """Only the fields sent are changed. Pages sent replace the current ones."""

    model_config = ConfigDict(str_strip_whitespace=True)

    question: Question | None = None
    answer: Answer | None = None
    category: Category | None = None
    on_faqs_page: bool | None = None
    on_second_opinion_page: bool | None = None
    treatment_ids: list[uuid.UUID] | None = None

    @field_validator(
        "question", "answer", "category", "on_faqs_page", "on_second_opinion_page", "treatment_ids"
    )
    @classmethod
    def not_null(cls, v):
        # Runs only for fields that were sent: these columns can't be emptied
        if v is None:
            raise ValueError("cannot be null")
        return v


class FAQReorder(BaseModel):
    """Every FAQ of one category on one page, in the new order."""

    treatment_id: uuid.UUID | None = None  # a treatment page; None = the page below
    page: StandalonePage = "faqs"  # used when treatment_id is None
    ids: Annotated[list[uuid.UUID], Field(min_length=1, max_length=100)]

    @field_validator("ids")
    @classmethod
    def no_repeats(cls, v):
        if len(set(v)) != len(v):
            raise ValueError("ids must not repeat")
        return v
