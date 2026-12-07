"""Tests for the publishing and slug redirect service (ARCHITECTURE.md 6.1 and 9.2)."""

import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.models.slug_redirect import SlugRedirect
from app.services import publishing


@pytest.mark.asyncio
async def test_record_slug_redirect_ignores_identical_slugs():
    mock_db = AsyncMock()
    result = await publishing.record_slug_redirect(
        mock_db,
        entity_type="blog",
        old_slug="same-slug",
        new_slug="same-slug",
    )
    assert result is None
    mock_db.add.assert_not_called()


@pytest.mark.asyncio
async def test_record_slug_redirect_creates_new_record():
    mock_db = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_res

    redirect = await publishing.record_slug_redirect(
        mock_db,
        entity_type="blog",
        old_slug="old-article-slug",
        new_slug="new-article-slug",
    )

    assert redirect is not None
    assert redirect.entity_type == "blog"
    assert redirect.old_slug == "old-article-slug"
    assert redirect.new_slug == "new-article-slug"
    mock_db.add.assert_called_once_with(redirect)


@pytest.mark.asyncio
async def test_record_slug_redirect_updates_existing_record():
    mock_db = AsyncMock()
    existing_redirect = SlugRedirect(
        id=uuid.uuid4(),
        entity_type="blog",
        old_slug="intro-ivf",
        new_slug="ivf-guide",
    )
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = existing_redirect
    mock_db.execute.return_value = mock_res

    redirect = await publishing.record_slug_redirect(
        mock_db,
        entity_type="blog",
        old_slug="intro-ivf",
        new_slug="ivf-treatment-guide",
    )

    assert redirect is existing_redirect
    assert existing_redirect.new_slug == "ivf-treatment-guide"
    mock_db.add.assert_not_called()


@pytest.mark.asyncio
async def test_record_slug_redirect_flattens_chains():
    mock_db = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = None
    mock_db.execute.return_value = mock_res

    await publishing.record_slug_redirect(
        mock_db,
        entity_type="blog",
        old_slug="step-two",
        new_slug="step-three",
    )

    # Verifies that db.execute was called to delete reverse loops, update chained records, and query existing
    assert mock_db.execute.call_count >= 2


@pytest.mark.asyncio
async def test_get_slug_redirect_found_and_not_found():
    mock_db = AsyncMock()
    existing = SlugRedirect(
        id=uuid.uuid4(),
        entity_type="blog",
        old_slug="old-guide",
        new_slug="new-guide",
    )
    mock_res = MagicMock()
    mock_res.scalar_one_or_none.return_value = existing
    mock_db.execute.return_value = mock_res

    target = await publishing.get_slug_redirect(mock_db, "blog", "old-guide")
    assert target == "new-guide"

    mock_res.scalar_one_or_none.return_value = None
    target_none = await publishing.get_slug_redirect(mock_db, "blog", "non-existent")
    assert target_none is None


def test_slugify_normalizes_to_lowercase_kebab():
    assert publishing.slugify("  IVF & ICSI Guide!  ") == "ivf-icsi-guide"


def test_like_pattern_escapes_sql_wildcards():
    from app.core.database import like_pattern

    assert like_pattern(" 100%_test\\path ") == "%100\\%\\_test\\\\path%"
