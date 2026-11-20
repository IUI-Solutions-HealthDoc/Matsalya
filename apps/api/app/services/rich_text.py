"""Helpers for Tiptap rich text JSON (story content, page bodies)."""

from typing import Any


def has_text(node: Any) -> bool:
    """True if this Tiptap document (or any node inside it) holds non-blank text."""
    if isinstance(node, list):
        return any(has_text(child) for child in node)
    if not isinstance(node, dict):
        return False
    text = node.get("text")
    return (isinstance(text, str) and text.strip() != "") or has_text(node.get("content"))


def plain_text(node: Any) -> str:
    """The node's text. Runs inside a paragraph join as written (a bold "Hel" + "lo" stays
    "Hello"); paragraphs and other blocks are separated by a space."""
    if isinstance(node, list):
        return " ".join(plain_text(child) for child in node)
    if not isinstance(node, dict):
        return ""
    text = node.get("text")
    if isinstance(text, str):
        return text
    if node.get("type") == "hardBreak":  # a line break inside a paragraph
        return " "
    children = node.get("content")
    if not isinstance(children, list):
        return ""
    inline = any(isinstance(c, dict) and "text" in c for c in children)
    return ("" if inline else " ").join(plain_text(child) for child in children)


def excerpt(doc: Any, max_length: int = 180) -> str | None:
    """The document's opening words as plain text, cut at a word and ended with "…" if longer.
    None when the document has no text."""
    text = " ".join(plain_text(doc).split())  # single spaces, no line breaks
    if not text:
        return None
    if len(text) <= max_length:
        return text
    head = text[: max_length + 1]  # one extra character shows whether a word ends at the limit
    cut = head.rsplit(" ", 1)[0] if " " in head else text[:max_length]
    return cut.rstrip(" ,;:.-") + "…"
