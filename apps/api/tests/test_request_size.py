"""The request size limit: a body over 1MB (10MB plus the form for a media upload) gets 413."""

import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.core.request_size import (
    MAX_BODY,
    MAX_UPLOAD_BODY,
    TOO_LARGE,
    UPLOAD_PATH,
    RequestSizeLimitMiddleware,
)
from app.main import app
from tests.helpers import log_in
from tests.test_blog import make_test_blog_post

FORM_PATH = "/api/v1/enquiries"


async def send_through_limit(path=FORM_PATH, chunks=(b"",), stated: str | None = None):
    """Runs one request through the limit alone. Returns its status and what the route behind it
    saw: whether it ran and how many bytes it read."""
    seen = {"ran": False, "read": 0}

    async def route(scope, receive, send):
        seen["ran"] = True
        more = True
        while more:
            message = await receive()
            seen["read"] += len(message.get("body", b""))
            more = message.get("more_body", False)
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    messages = iter(
        {"type": "http.request", "body": chunk, "more_body": i < len(chunks) - 1}
        for i, chunk in enumerate(chunks)
    )
    replies = []

    async def receive():
        return next(messages)

    async def send(message):
        replies.append(message)

    headers = [(b"content-length", stated.encode())] if stated is not None else []
    scope = {"type": "http", "method": "POST", "path": path, "headers": headers}
    await RequestSizeLimitMiddleware(route)(scope, receive, send)
    status = next(m["status"] for m in replies if m["type"] == "http.response.start")
    return status, seen


async def test_a_body_stated_over_the_limit_is_refused_before_it_is_read():
    status, seen = await send_through_limit(chunks=(b"a" * 10,), stated=str(MAX_BODY + 1))
    assert status == 413
    assert seen == {"ran": False, "read": 0}


async def test_a_body_without_a_stated_size_is_stopped_at_the_limit():
    chunk = b"a" * (256 * 1024)
    with pytest.raises(HTTPException) as refused:
        await send_through_limit(chunks=(chunk,) * 5)  # 1.25MB, no Content-Length
    assert (refused.value.status_code, refused.value.detail) == (413, TOO_LARGE)


async def test_a_small_body_reaches_the_route_whole():
    body = b'{"name": "Ananya Verma"}'
    status, seen = await send_through_limit(chunks=(body,), stated=str(len(body)))
    assert status == 200
    assert seen == {"ran": True, "read": len(body)}


@pytest.mark.parametrize(
    ("path", "limit"),
    [(FORM_PATH, MAX_BODY), (UPLOAD_PATH, MAX_UPLOAD_BODY)],
    ids=["form", "upload"],
)
async def test_exactly_the_limit_passes_and_one_byte_more_is_refused(path, limit):
    status, seen = await send_through_limit(path, (b"a" * limit,), str(limit))
    assert (status, seen["read"]) == (200, limit)
    status, _ = await send_through_limit(path, (b"a",), str(limit + 1))
    assert status == 413


async def test_a_media_upload_may_be_larger_than_a_form():
    two_mb = 2 * 1024 * 1024
    assert (await send_through_limit(UPLOAD_PATH, (b"a" * two_mb,), str(two_mb)))[0] == 200
    assert (await send_through_limit(FORM_PATH, (b"a",), str(two_mb)))[0] == 413


@pytest.mark.parametrize("stated", ["abc", "-1", "1e9", ""])
async def test_a_broken_size_header_is_refused(stated):
    status, seen = await send_through_limit(chunks=(b"{}",), stated=stated)
    assert status == 413
    assert seen["ran"] is False


def test_the_refusal_is_a_normal_api_reply_with_the_security_headers():
    """Through the real app: a body sent without its size, over the limit, gets the JSON 413."""

    def over_a_megabyte():
        for _ in range(5):
            yield b"a" * (256 * 1024)

    res = TestClient(app).post(
        FORM_PATH, content=over_a_megabyte(), headers={"Content-Type": "application/json"}
    )
    assert (res.status_code, res.json()) == (413, {"detail": TOO_LARGE})
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"


def long_article(words: int) -> dict:
    """An article in the editor's format: headings, paragraphs with bold and links, lists and
    library pictures, like a real long blog post."""
    sentence = "Hormone levels and follicle growth are monitored closely before egg collection. "
    paragraph = {
        "type": "paragraph",
        "content": [
            {"type": "text", "text": sentence * 8},
            {"type": "text", "text": "important", "marks": [{"type": "bold"}]},
            {
                "type": "text",
                "text": "read more",
                "marks": [
                    {"type": "link", "attrs": {"href": "https://matsalya.com/treatments/ivf"}}
                ],
            },
        ],
    }
    section = [
        {"type": "heading", "attrs": {"level": 2}, "content": [{"type": "text", "text": "Step"}]},
        *[paragraph] * 4,
        {"type": "bulletList", "content": [{"type": "listItem", "content": [paragraph]}] * 2},
        {"type": "image", "attrs": {"src": f"https://media.matsalya.com/{uuid.uuid4()}.webp"}},
    ]
    words_per_section = 6 * 8 * len(sentence.split())
    return {"type": "doc", "content": section * (words // words_per_section + 1)}


def test_a_very_long_article_still_saves(monkeypatch):
    """A 30,000-word article is far below the limit, so an editor is never stopped by it."""
    article = long_article(30_000)
    created = make_test_blog_post(content=article, status="draft", published_at=None)
    db = AsyncMock()
    db.add = MagicMock()
    no_duplicate, fetched = MagicMock(), MagicMock()
    no_duplicate.scalar_one_or_none.return_value = None
    fetched.scalar_one.return_value = created
    db.execute.side_effect = [no_duplicate, fetched]
    app.dependency_overrides[get_db] = lambda: db
    log_in("admin")
    try:
        payload = {"title": "Everything about IVF", "content": article, "status": "draft"}
        res = TestClient(app).post("/api/v1/blog", json=payload)
    finally:
        log_in(None)
        app.dependency_overrides.pop(get_db, None)

    assert res.status_code == 201
    assert len(res.request.content) > 300 * 1024  # really is a long one
    assert db.add.call_args.args[0].content == article
