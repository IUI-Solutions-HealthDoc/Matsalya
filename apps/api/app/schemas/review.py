import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, computed_field, field_validator

from app.schemas.person_name import review_name

# The consent wording patients tick in the review form (apps/web/components/reviews/review-form.tsx),
# by version. Each review stores the version it was sent with, so we can show what was agreed to.
# To change the wording: add a new version here (never edit an old one) and update the form.
CONSENT_WORDING = {1: "I agree that Matsalya may publish this review on its website."}
CONSENT_VERSION = max(CONSENT_WORDING)

Name = Annotated[str, Field(max_length=120)]  # an admin may write it freely, e.g. add "Dr."


def _check_sent_name(value):
    # Checked before ReviewCreate trims spaces, so a space at the start is refused, not hidden
    return review_name(value) if isinstance(value, str) else value


# From the website: part of the name is shown publicly, so letters only (no phone number or email)
SentName = Annotated[Name, BeforeValidator(_check_sent_name)]
Body = Annotated[str, Field(min_length=1, max_length=600)]
Rating = Annotated[int, Field(ge=1, le=5)]
ReviewPage = Literal["home", "about"]
NO_NAME = "A Matsalya patient"


def display_name(name: str | None) -> str:
    """First name(s) and the surname's initial, each word starting with a capital letter:
    "anjali & rohit kapoor" -> "Anjali & Rohit K."."""
    words = [w[0].upper() + w[1:] for w in (name or "").split()]  # only the first letter changes
    if not words:
        return NO_NAME
    if len(words) == 1 or words[-2] in {"&", "and"}:
        return " ".join(words)  # a first name only ("Ritu", "Anjali & Rohit")
    return " ".join([*words[:-1], f"{words[-1][0].upper()}."])


class ReviewCreate(BaseModel):
    """Sent from the website's review form. Always saved as pending."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: SentName | None = None
    body: Body
    rating: Rating  # required for new reviews; older ones without a rating stay as they are
    consent: Literal[True]  # "Matsalya may publish this review on its website"
    honeypot: str | None = Field(default=None, max_length=100)
    turnstile_token: str | None = Field(default=None, max_length=2048)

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
