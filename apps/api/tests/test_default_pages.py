import importlib.util
from pathlib import Path
from types import ModuleType
from unittest.mock import MagicMock

import sqlalchemy as sa

from app import seed
from app.default_pages import DEFAULT_PAGES, FIRST_PRIVACY_VERSION

API_DIR = Path(__file__).resolve().parents[1]
MIGRATION = API_DIR / "migrations/versions/3a7cbdb93655_create_default_pages.py"
SLUGS = {"about", "facility", "second-opinion", "privacy-policy", "terms"}


def _load_migration() -> ModuleType:
    spec = importlib.util.spec_from_file_location("default_pages_migration", MIGRATION)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class FakeConnection:
    """Answers the "which slugs are live?" query with `live` and records every insert."""

    def __init__(self, live: set[str]):
        self.live = live
        self.query: sa.Select | None = None
        self.inserts: list[tuple[str, dict]] = []

    def execute(self, statement):
        if isinstance(statement, sa.Select):
            self.query = statement
            return MagicMock(scalars=lambda: iter(self.live))
        self.inserts.append((statement.table.name, statement.compile().params))
        return MagicMock()


def _rows(conn: FakeConnection, table: str) -> list[dict]:
    return [values for name, values in conn.inserts if name == table]


def test_an_empty_database_gets_every_default_page_published():
    conn = FakeConnection(live=set())

    added = _load_migration().create_default_pages(conn)

    pages = _rows(conn, "pages")
    assert set(added) == {page["slug"] for page in pages} == SLUGS
    by_slug = {spec["slug"]: spec for spec in DEFAULT_PAGES}
    for page in pages:
        spec = by_slug[page["slug"]]
        assert page["status"] == "published" and page["published_at"] is not None
        assert (page["title"], page["body"]) == (spec["title"], spec["body"])
        assert page["meta_title"] == spec["meta_title"]
        assert page["is_legal"] == spec.get("is_legal", False)
        assert (page["version"], page["lock_version"]) == (1, 1)


def test_the_privacy_policy_gets_its_first_version_for_consents():
    conn = FakeConnection(live=set())

    _load_migration().create_default_pages(conn)

    (privacy,) = [page for page in _rows(conn, "pages") if page["slug"] == "privacy-policy"]
    (version,) = _rows(conn, "page_versions")
    assert version["page_id"] == privacy["id"]
    assert version["version"] == FIRST_PRIVACY_VERSION
    assert (version["title"], version["body"]) == (privacy["title"], privacy["body"])


def test_pages_that_already_exist_are_left_alone():
    # e.g. an About page an admin has edited, and a Privacy Policy with its versions
    conn = FakeConnection(live={"about", "privacy-policy"})

    added = _load_migration().create_default_pages(conn)

    assert set(added) == SLUGS - {"about", "privacy-policy"}
    assert {page["slug"] for page in _rows(conn, "pages")} == set(added)
    assert _rows(conn, "page_versions") == []


def test_a_soft_deleted_page_does_not_count_as_existing():
    conn = FakeConnection(live=set())

    _load_migration().create_default_pages(conn)

    assert "pages.deleted_at IS NULL" in str(conn.query)


def test_the_seed_uses_the_default_pages_text():
    fields = ("title", "body", "is_medical", "is_legal", "meta_title", "meta_description")
    seeded = {page["slug"]: page for page in seed.SEED_PAGES}

    assert set(seeded) == SLUGS
    for spec in DEFAULT_PAGES:
        assert {f: seeded[spec["slug"]].get(f) for f in fields} == {f: spec.get(f) for f in fields}
