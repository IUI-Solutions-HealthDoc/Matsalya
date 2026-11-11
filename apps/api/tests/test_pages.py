from sqlalchemy import Index
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateIndex

from app.models.page import Page


def _slug_indexes() -> list[Index]:
    return [ix for ix in Page.__table__.indexes if [c.name for c in ix.columns] == ["slug"]]


def test_page_slug_has_one_unique_index():
    indexes = _slug_indexes()

    assert len(indexes) == 1
    assert indexes[0].unique is True


def test_page_slug_unique_index_ignores_soft_deleted_rows():
    (index,) = _slug_indexes()

    sql = str(CreateIndex(index).compile(dialect=postgresql.dialect()))

    assert sql == (
        "CREATE UNIQUE INDEX uq_pages_slug_active ON pages (slug) WHERE deleted_at IS NULL"
    )


def test_page_slug_column_is_not_fully_unique():
    # A plain unique=True would block reusing a soft-deleted page's slug
    assert not Page.__table__.c.slug.unique
