"""Tests for the Tiptap rich text helpers."""

import pytest

from app.services.rich_text import excerpt, has_text, is_safe_url, sanitize_tiptap


def paragraph(text: str) -> dict:
    return {"type": "paragraph", "content": [{"type": "text", "text": text}]}


@pytest.mark.parametrize(
    "doc",
    [
        None,
        "not a document",
        {"type": "doc", "content": []},
        {"type": "doc", "content": [{"type": "paragraph"}]},
        {"type": "doc", "content": [paragraph("   ")]},
    ],
)
def test_blank_documents_have_no_text(doc):
    assert has_text(doc) is False


def test_finds_text_nested_inside_other_blocks():
    quote = {"type": "blockquote", "content": [paragraph("Hello")]}
    assert has_text({"type": "doc", "content": [quote]}) is True


def doc(*blocks: dict) -> dict:
    return {"type": "doc", "content": list(blocks)}


@pytest.mark.parametrize(
    "blank", [None, "not a document", doc(), doc({"type": "paragraph"}), doc(paragraph("  \n "))]
)
def test_excerpt_of_a_blank_document_is_none(blank):
    assert excerpt(blank) is None


def test_excerpt_joins_paragraphs_with_one_space():
    assert excerpt(doc(paragraph("We waited.  "), paragraph("\nThen hope."))) == (
        "We waited. Then hope."
    )


def test_excerpt_keeps_words_split_by_formatting_whole():
    bold_start = {
        "type": "paragraph",
        "content": [
            {"type": "text", "text": "Hel", "marks": [{"type": "bold"}]},
            {"type": "text", "text": "lo there"},
        ],
    }
    assert excerpt(doc(bold_start)) == "Hello there"


def test_excerpt_treats_a_line_break_as_a_space():
    lines = {
        "type": "paragraph",
        "content": [
            {"type": "text", "text": "One"},
            {"type": "hardBreak"},
            {"type": "text", "text": "two"},
        ],
    }
    assert excerpt(doc(lines)) == "One two"


def test_excerpt_reads_lists_and_quotes():
    item = {"type": "listItem", "content": [paragraph("First")]}
    quote = {"type": "blockquote", "content": [paragraph("Second")]}
    assert excerpt(doc({"type": "bulletList", "content": [item]}, quote)) == "First Second"


def test_long_text_is_cut_at_a_word_and_marked():
    text = "Every month brought the same hope, and the same disappointment again."

    short = excerpt(doc(paragraph(text)), max_length=40)

    assert short == "Every month brought the same hope, and…"
    assert len(short) <= 41


def test_text_at_the_limit_is_not_cut():
    assert excerpt(doc(paragraph("a" * 10)), max_length=10) == "a" * 10


def test_one_overlong_word_is_cut_hard():
    assert excerpt(doc(paragraph("a" * 50)), max_length=10) == "a" * 10 + "…"


@pytest.mark.parametrize(
    ("url", "allow_mail_tel", "expected"),
    [
        ("https://matsalya.com/ivf", False, True),
        ("http://localhost:3000/img.png", False, True),
        ("/treatments/ivf", False, True),
        ("mailto:care@matsalya.com", True, True),
        ("tel:+919876543210", True, True),
        ("mailto:care@matsalya.com", False, False),
        ("javascript:alert(1)", True, False),
        ("data:text/html,<script>alert(1)</script>", False, False),
        ("//evil.com/phish", True, False),
        ("/\\evil.com", True, False),
        ("", True, False),
    ],
)
def test_is_safe_url(url, allow_mail_tel, expected):
    assert is_safe_url(url, allow_mail_tel=allow_mail_tel) is expected


def test_sanitize_tiptap_strips_unsafe_links_and_images():
    dirty = doc(
        {
            "type": "paragraph",
            "content": [
                {
                    "type": "text",
                    "text": "Bad",
                    "marks": [
                        {"type": "link", "attrs": {"href": "javascript:void(0)"}},
                        {"type": "bold"},
                    ],
                },
                {
                    "type": "text",
                    "text": "Good",
                    "marks": [{"type": "link", "attrs": {"href": "https://matsalya.com"}}],
                },
            ],
        },
        {"type": "image", "attrs": {"src": "data:image/svg+xml;base64,PHN2Zz4="}},
        {"type": "image", "attrs": {"src": "https://media.matsalya.com/ok.jpg"}},
    )

    clean = sanitize_tiptap(dirty)
    para_children = clean["content"][0]["content"]
    assert para_children[0]["marks"] == [{"type": "bold"}]
    assert para_children[1]["marks"] == [
        {"type": "link", "attrs": {"href": "https://matsalya.com"}}
    ]
    assert len(clean["content"]) == 2
    assert clean["content"][1]["attrs"]["src"] == "https://media.matsalya.com/ok.jpg"
