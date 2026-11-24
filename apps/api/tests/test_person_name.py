"""Tests for the name rule on the public forms (app/schemas/person_name.py): letters only, each space
right after a letter, "&" only on the review form, a name required only for Book Your Consultation."""

import re
from datetime import UTC, datetime
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app
from app.schemas.person_name import NAME_ERROR, letters_only, review_name

REFUSED = re.escape(NAME_ERROR)


@pytest.mark.parametrize(
    ("name", "saved"),
    [
        ("Anjali Kapoor", "Anjali Kapoor"),
        ("Anjali Rani Kapoor", "Anjali Rani Kapoor"),  # a middle name
        ("ravi shankar jai singh", "ravi shankar jai singh"),  # saved as typed
        ("प्रिया शर्मा", "प्रिया शर्मा"),  # Hindi letters and vowel signs
        ("Anjali Kapoor ", "Anjali Kapoor"),  # a space at the end is fine, but not saved
    ],
)
def test_both_forms_accept_letters_with_one_space_between_words(name, saved):
    assert letters_only(name) == saved
    assert review_name(name) == saved


@pytest.mark.parametrize(
    "name",
    [
        " Anjali",  # a space at the start
        "Anjali  Kapoor",  # two spaces in a row
        "Dr. Mehta",  # a title: the admin may add it later
        "D'Souza",
        "Mary-Ann",
        "Ravi 98765",  # a phone number
        "ravi@mail.com",
        "www.spam.example",
        "<b>Ravi</b>",
        "Ravi😊",
        "& Anjali",  # "&" only between two names
        "Anjali &",
        "Anjali&Rohit",
    ],
)
def test_both_forms_refuse_anything_else(name):
    for check in (letters_only, review_name):
        with pytest.raises(ValueError, match=REFUSED):
            check(name)


def test_and_joins_a_couple_only_on_the_review_form():
    assert review_name("Anjali & Rohit Kapoor") == "Anjali & Rohit Kapoor"
    with pytest.raises(ValueError, match=REFUSED):
        letters_only("Anjali & Rohit Kapoor")


@pytest.mark.parametrize("name", ["", "   "])
def test_a_name_is_required_only_for_a_consultation(name):
    assert review_name(name) == ""  # the review form's name is optional
    with pytest.raises(ValueError, match="Please enter your name"):
        letters_only(name)


@pytest.mark.parametrize("name", [" Anjali", "Ravi 98765", "Anjali & Rohit"])
def test_book_your_consultation_refuses_a_bad_name(name):
    db = AsyncMock()
    app.dependency_overrides[get_db] = lambda: db
    payload = {
        "type": "appointment_request",
        "name": name,
        "phone": "9876543210",
        "email": "anjali@example.com",
        "consent_given_at": datetime.now(UTC).isoformat(),
        "consent_policy_version": 1,
    }

    response = TestClient(app).post("/api/v1/enquiries", json=payload)
    app.dependency_overrides.clear()

    assert response.status_code == 422
    assert NAME_ERROR in response.json()["detail"][0]["msg"]
    db.add.assert_not_called()
