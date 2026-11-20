"""Tests for the revalidation service: the dependency map and the call to the website."""

import asyncio
import json
import logging

import httpx
import pytest

from app.core.config import settings
from app.services import revalidation as rv

# ------------------------------------------------------------------------------
# 1. Dependency map (ARCHITECTURE.md section 9.2)
# ------------------------------------------------------------------------------


def test_treatment_tags_include_old_slug_after_rename():
    assert rv.treatment_tags("ivf") == ["treatments", "treatment:ivf", "home", "stories"]
    assert rv.treatment_tags("ivf", old_slug="in-vitro")[-1] == "treatment:in-vitro"
    assert rv.treatment_tags("ivf", old_slug="ivf") == rv.treatment_tags("ivf")  # not renamed


def test_faq_tags_cover_faqs_page_and_each_treatment_page():
    assert rv.faq_tags() == ["faqs"]  # a global FAQ
    assert rv.faq_tags(["ivf", None, "icsi"]) == ["faqs", "treatment:ivf", "treatment:icsi"]


@pytest.mark.parametrize(
    ("tags", "own_tag"),
    [
        (rv.blog_tags("first-visit"), "blog:first-visit"),
        (rv.story_tags(), "stories"),
        (rv.stat_tags(), "stats"),
        (rv.settings_tags(), "settings"),
    ],
)
def test_story_blog_stat_and_settings_also_refresh_home(tags, own_tag):
    assert own_tag in tags
    assert "home" in tags


def test_only_home_page_pages_refresh_home():
    assert rv.page_tags("about") == ["pages", "page:about", "home"]
    assert rv.page_tags("terms") == ["pages", "page:terms"]


# ------------------------------------------------------------------------------
# 2. Calling the website's /api/revalidate route
# ------------------------------------------------------------------------------


@pytest.fixture
def fake_website(monkeypatch):
    """Replaces the network: `handler` decides what the website answers."""
    sent: list[httpx.Request] = []
    state = {"handler": lambda request: httpx.Response(200, json={"revalidated": True})}

    def transport(request):
        sent.append(request)
        return state["handler"](request)

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        rv.httpx,
        "AsyncClient",
        lambda **kwargs: real_client(transport=httpx.MockTransport(transport), **kwargs),
    )
    monkeypatch.setattr(settings, "FRONTEND_URL", "http://web.test/")
    monkeypatch.setattr(settings, "REVALIDATE_SECRET", "test-secret")
    return sent, state


def test_sends_tags_with_secret_to_the_website(fake_website):
    sent, _ = fake_website

    asyncio.run(rv.revalidate(["faqs", "treatment:ivf", "faqs"]))

    (request,) = sent
    assert str(request.url) == "http://web.test/api/revalidate"
    assert request.headers["x-revalidate-secret"] == "test-secret"
    assert json.loads(request.content) == {"tags": ["faqs", "treatment:ivf"]}  # repeats removed


def test_unreachable_website_is_logged_not_raised(fake_website, caplog):
    _, state = fake_website

    def refuse(request):
        raise httpx.ConnectError("connection refused", request=request)

    state["handler"] = refuse

    with caplog.at_level(logging.WARNING):
        asyncio.run(rv.revalidate(["faqs"]))  # must not raise

    assert "Revalidation failed" in caplog.text
    assert "test-secret" not in caplog.text


@pytest.mark.parametrize("status_code", [401, 500])
def test_error_reply_is_logged_not_raised(fake_website, caplog, status_code):
    _, state = fake_website
    state["handler"] = lambda request: httpx.Response(status_code)

    with caplog.at_level(logging.WARNING):
        asyncio.run(rv.revalidate(["faqs"]))

    assert "Revalidation failed" in caplog.text


def test_no_tags_means_no_request(fake_website):
    sent, _ = fake_website

    asyncio.run(rv.revalidate([]))

    assert sent == []
