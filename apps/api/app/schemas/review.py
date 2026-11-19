import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator

Name = Annotated[str, Field(max_length=120)]
Body = Annotated[str, Field(min_length=1, max_length=600)]
Rating = Annotated[int, Field(ge=1, le=5)]
ReviewPage = Literal["home", "about"]
NO_NAME = "A Matsalya patient"


def display_name(name: str | None) -> str:
    """First name(s) and the surname's initial: "Anjali & Rohit Kapoor" -> "Anjali & Rohit K."."""
    words = (name or "").split()
    if not words:
        return NO_NAME
    if len(words) == 1 or words[-2] in {"&", "and"}:
        return " ".join(words)  # a first name only ("Ritu", "Anjali & Rohit")
    return " ".join([*words[:-1], f"{words[-1][0].upper()}."])


class ReviewCreate(BaseModel):
    """Sent from the website's review form. Always saved as pending."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: Name | None = None
    body: Body
    rating: Rating  # required for new reviews; older ones without a rating stay as they are
    consent: Literal[True]  # "Matsalya may publish this review on its website"
    honeypot: str | None = Field(default=None, max_length=100)
    turnstile_token: str | None = None

    @field_validator("name")
    @classmethod
    def blank_is_no_name(cls, v: str | None) -> str | None:
        return v or None


class ReviewItem(BaseModel):
    """A published review as the website shows it. Never the full surname."""

    id: uuid.UUID
    display_name: str
    body: str
    rating: int | None


class ReviewAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str | None
    body: str
    rating: int | None
    status: str  # pending | published
    on_homepage: bool
    on_about: bool
    consent_at: datetime
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def display_name(self) -> str:
        """How the website shows the name, so the admin sees it before publishing."""
        return display_name(self.name)


class ReviewUpdate(BaseModel):
    """Only the fields sent change. The admin may shorten a review or remove private details."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: Name | None = None
    body: Body | None = None
    rating: Rating | None = None
    on_homepage: bool | None = None
    on_about: bool | None = None

    @field_validator("body", "on_homepage", "on_about")
    @classmethod
    def not_null(cls, v):
        # Runs only for fields that were sent: these can't be emptied
        if v is None:
            raise ValueError("cannot be null")
        return v
