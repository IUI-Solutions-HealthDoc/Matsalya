"""Tests for the Tiptap rich text helpers."""

import pytest

from app.services.rich_text import has_text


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
