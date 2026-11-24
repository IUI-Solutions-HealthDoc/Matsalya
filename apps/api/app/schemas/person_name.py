"""The rule for a person's name sent from the public forms (Book Your Consultation and reviews).

Words of letters (any language, Hindi too), each space right after a letter: "Anjali Rani Kapoor".
No digits, symbols or titles like "Dr." (an admin may add those later). A space at the end is
removed; a space at the start or two in a row are refused.
Reviews may also join two people with "&": "Anjali & Rohit Kapoor".
The website checks the same rule (apps/web/lib/person-name.ts).
"""

import unicodedata

NAME_ERROR = "Please use letters only in your name, with one space between words."


def _is_word(word: str) -> bool:
    # L = letters; M = the marks that join letters, like Hindi vowel signs
    return (
        bool(word)
        and unicodedata.category(word[0])[0] == "L"
        and all(unicodedata.category(c)[0] in "LM" for c in word)
    )


def _check(name: str, *, required: bool, allow_and: bool) -> str:
    name = name.rstrip(" ")  # a space at the end is fine; it isn't saved
    if not name:
        if required:
            raise ValueError("Please enter your name.")
        return name
    words = name.split(" ")  # a space at the start or two in a row leave an empty "word"
    last = len(words) - 1
    if not all(
        _is_word(w) or (allow_and and w == "&" and 0 < i < last) for i, w in enumerate(words)
    ):
        raise ValueError(NAME_ERROR)
    return name


def letters_only(name: str) -> str:
    """Pydantic validator for Book Your Consultation (name required): "Anjali Kapoor"."""
    return _check(name, required=True, allow_and=False)


def review_name(name: str) -> str:
    """Pydantic validator for reviews (name optional), which may name a couple:
    "Anjali & Rohit Kapoor"."""
    return _check(name, required=False, allow_and=True)
