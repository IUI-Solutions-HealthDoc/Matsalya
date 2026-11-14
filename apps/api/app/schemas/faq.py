import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Input rules, shared by create and update so the two can't drift apart
Question = Annotated[str, Field(min_length=1, max_length=500)]
Answer = Annotated[str, Field(min_length=1, max_length=5000)]
# Open-ended list (general, process, ...): check the format, not a fixed set
Category = Annotated[str, Field(max_length=50, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
Order = Annotated[int, Field(ge=0)]


class FAQItem(BaseModel):
    """Public FAQ. Never includes status, treatment_id or deleted_at."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    question: str
    answer: str
    category: str
    order: int


class FAQAdmin(FAQItem):
    """FAQ as the admin sees it, drafts included."""

    treatment_id: uuid.UUID | None
    status: str
    created_at: datetime
    updated_at: datetime


class FAQCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    question: Question
    answer: Answer
    category: Category = "general"
    treatment_id: uuid.UUID | None = None  # None = global FAQ
    order: Order = 0


class FAQUpdate(BaseModel):
    """Only the fields sent are changed. treatment_id may be null (makes the FAQ global)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    question: Question | None = None
    answer: Answer | None = None
    category: Category | None = None
    treatment_id: uuid.UUID | None = None
    order: Order | None = None

    @field_validator("question", "answer", "category", "order")
    @classmethod
    def not_null(cls, v):
        # Runs only for fields that were sent: these columns can't be emptied
        if v is None:
            raise ValueError("cannot be null")
        return v


class FAQReorder(BaseModel):
    """Every FAQ of one group (same category and "Shown on"), in the new order."""

    ids: Annotated[list[uuid.UUID], Field(min_length=1, max_length=100)]

    @field_validator("ids")
    @classmethod
    def no_repeats(cls, v):
        if len(set(v)) != len(v):
            raise ValueError("ids must not repeat")
        return v
