"""Offline tests for the public Treatment response schemas (no database needed)."""

import uuid
from datetime import UTC, datetime
from types import SimpleNamespace
from typing import cast

from sqlalchemy import Index, Table
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateIndex

from app.models.treatment import Treatment
from app.schemas.treatment import TreatmentDetail, TreatmentListItem

PRIVATE_FIELDS = {"pending_changes", "lock_version", "deleted_at", "status"}


def make_row(**overrides):
    """A stand-in for a Treatment DB row, including internal fields that must not leak."""
    row = {
        "id": uuid.uuid4(),
        "slug": "ivf",
        "title": "IVF",
        "short_description": "In vitro fertilisation",
        "featured_media": None,
        "order": 1,
        "who_its_for": [{"title": "Blocked tubes", "text": "When tubes are blocked."}],
        "process_steps": [
            {"title": "Stimulation", "description": "Injections.", "duration": "10–12 days"},
            {"title": "Egg retrieval", "description": "A short procedure."},
        ],
        "body": {"type": "doc", "content": []},
        "meta_title": "IVF Treatment",
        "meta_description": "IVF at Matsalya",
        "published_at": datetime(2026, 1, 1, tzinfo=UTC),
        "updated_at": datetime(2026, 1, 2, tzinfo=UTC),
        # Internal fields
        "pending_changes": {"title": "Unpublished draft title"},
        "lock_version": 3,
        "deleted_at": None,
        "status": "published",
    }
    row.update(overrides)
    return SimpleNamespace(**row)


def test_detail_contains_all_expected_fields():
    data = TreatmentDetail.model_validate(make_row()).model_dump()

    assert set(data) == {
        "id",
        "slug",
        "title",
        "short_description",
        "featured_media",
        "order",
        "who_its_for",
        "process_steps",
        "body",
        "meta_title",
        "meta_description",
        "published_at",
        "updated_at",
    }
    assert data["title"] == "IVF"  # the live title, not the draft in pending_changes


def test_private_fields_never_in_output():
    row = make_row()
    for schema in (TreatmentListItem, TreatmentDetail):
        data = schema.model_validate(row).model_dump()
        assert PRIVATE_FIELDS.isdisjoint(data), schema.__name__


def test_null_json_lists_become_empty_lists():
    data = TreatmentDetail.model_validate(make_row(who_its_for=None, process_steps=None))

    assert data.who_its_for == []
    assert data.process_steps == []


def test_steps_keep_order_and_duration_is_optional():
    steps = TreatmentDetail.model_validate(make_row()).process_steps

    assert [s.title for s in steps] == ["Stimulation", "Egg retrieval"]
    assert steps[0].duration == "10–12 days"
    assert steps[1].duration is None


def _slug_indexes() -> list[Index]:
    table = cast(Table, Treatment.__table__)
    return [ix for ix in table.indexes if [c.name for c in ix.columns] == ["slug"]]


def test_treatment_slug_has_one_unique_index():
    indexes = _slug_indexes()

    assert len(indexes) == 1
    assert indexes[0].unique is True


def test_treatment_slug_unique_index_ignores_soft_deleted_rows():
    (index,) = _slug_indexes()

    sql = str(CreateIndex(index).compile(dialect=postgresql.dialect()))

    assert sql == (
        "CREATE UNIQUE INDEX uq_treatments_slug_active ON treatments (slug) "
        "WHERE deleted_at IS NULL"
    )


def test_treatment_slug_column_is_not_fully_unique():
    # A plain unique=True would block reusing a soft-deleted treatment's slug
    table = cast(Table, Treatment.__table__)
    assert not table.c.slug.unique
