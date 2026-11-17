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
