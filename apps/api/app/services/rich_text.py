"""Helpers for Tiptap rich text JSON (story content, page bodies)."""

from typing import Annotated, Any
from urllib.parse import urlsplit

from pydantic import AfterValidator

SAFE_LINK_SCHEMES = {"http", "https", "mailto", "tel"}
SAFE_IMAGE_SCHEMES = {"http", "https"}


def is_safe_url(raw: Any, *, allow_mail_tel: bool = False) -> bool:
    """True for relative '/' paths or http(s) (and optionally mailto/tel) URLs."""
    if not isinstance(raw, str):
        return False
    trimmed = raw.strip()
    if not trimmed:
        return False
    if trimmed.startswith("/") and not trimmed.startswith("//") and not trimmed.startswith("/\\"):
        return True
    parsed = urlsplit(trimmed)
    allowed = SAFE_LINK_SCHEMES if allow_mail_tel else SAFE_IMAGE_SCHEMES
    return parsed.scheme.lower() in allowed and (
        bool(parsed.netloc) or parsed.scheme.lower() in {"mailto", "tel"}
    )


def sanitize_tiptap(node: Any) -> Any:
    """Recursively strips unsafe link hrefs and image srcs from a Tiptap JSON document."""
    if isinstance(node, list):
        cleaned = []
        for child in node:
            sanitized = sanitize_tiptap(child)
            if sanitized is not None:
                cleaned.append(sanitized)
        return cleaned
    if not isinstance(node, dict):
        return node

    if node.get("type") == "image":
        attrs = node.get("attrs")
        if not isinstance(attrs, dict) or not is_safe_url(attrs.get("src"), allow_mail_tel=False):
            return None

    result = dict(node)
    if isinstance(node.get("marks"), list):
        safe_marks = []
        for mark in node["marks"]:
            if isinstance(mark, dict) and mark.get("type") == "link":
                attrs = mark.get("attrs")
                if not isinstance(attrs, dict) or not is_safe_url(
                    attrs.get("href"), allow_mail_tel=True
                ):
                    continue
            safe_marks.append(mark)
        result["marks"] = safe_marks

    if isinstance(node.get("content"), list):
        result["content"] = sanitize_tiptap(node["content"])

    return result


RichTextDoc = Annotated[dict[str, Any], AfterValidator(sanitize_tiptap)]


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
