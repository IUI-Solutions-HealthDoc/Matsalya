import re
import uuid
from datetime import UTC, datetime
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from PIL import Image

from app import seed
from app.schemas.treatment import TreatmentDetail
from app.services.media import media_service, validate_file_magic_bytes

ALL_SEED_DATA = [
    seed.SEED_IMAGES,
    seed.SEED_PAGES,
    seed.SEED_TREATMENTS,
    seed.SEED_STORIES,
    seed.SEED_ENQUIRIES,
    seed.SEED_CONVERSION_EVENTS,
    seed.SEED_SLUG_REDIRECTS,
]

# ARCHITECTURE.md §10: no guaranteed outcomes, sex selection, unverifiable superlatives; no prices
BANNED_PHRASES = re.compile(
    r"guarantee|100\s*%|\bbest\b|#\s*1\b|\bno\.?\s*1\b|world[- ]class|sex[- ]selection|"
    r"gender[- ]selection|\bprice|\bcost\b|₹|\brs\.?\s*\d",
    re.IGNORECASE,
)


def _strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [s for v in value.values() for s in _strings(v)]
    if isinstance(value, list | tuple):
        return [s for v in value for s in _strings(v)]
    return []


def test_seed_text_has_no_banned_marketing_or_price_claims():
    offending = [s for s in _strings(ALL_SEED_DATA) if BANNED_PHRASES.search(s)]

    assert offending == []


def test_seed_slugs_are_unique_per_table():
    for rows in (seed.SEED_PAGES, seed.SEED_TREATMENTS, seed.SEED_STORIES):
        slugs = [row["slug"] for row in rows]
        assert len(slugs) == len(set(slugs))


def test_seed_stories_have_no_doctor_names():
    story_text = " ".join(_strings(seed.SEED_STORIES))

    assert not re.search(r"\bdr\b\.?|\bdoctor", story_text, re.IGNORECASE)


def test_seed_references_point_to_seeded_rows():
    treatment_slugs = {t["slug"] for t in seed.SEED_TREATMENTS}
    image_names = {i["filename"] for i in seed.SEED_IMAGES}

    for story in seed.SEED_STORIES:
        assert story["treatment_slug"] in treatment_slugs
        assert story["image"] in image_names
    for treatment in seed.SEED_TREATMENTS:
        assert treatment["image"] in image_names
    for page in seed.SEED_PAGES:
        assert set(page.get("gallery", [])) <= image_names
    for enquiry in seed.SEED_ENQUIRIES:
        assert enquiry.get("treatment_slug") in treatment_slugs | {None}
    for event in seed.SEED_CONVERSION_EVENTS:
        assert event["treatment_slug"] in treatment_slugs | {None}
    for redirect in seed.SEED_SLUG_REDIRECTS:
        assert redirect["new_slug"] in treatment_slugs


def test_seed_treatments_load_into_public_detail_schema():
    # id and updated_at are filled in by the database, so supply stand-ins here
    db_fields = {"id": uuid.uuid4(), "updated_at": datetime.now(UTC)}

    for spec in seed.SEED_TREATMENTS:
        detail = TreatmentDetail.model_validate({**spec, **db_fields})
        assert detail.who_its_for, spec["slug"]


def test_seed_rich_text_uses_tiptap_doc_format():
    # RichTextRenderer only shows text for TipTap docs: paragraph -> content -> text node
    bodies = [p["body"] for p in seed.SEED_PAGES]
    bodies += [t["body"] for t in seed.SEED_TREATMENTS]
    bodies += [s["content"] for s in seed.SEED_STORIES]

    for body in bodies:
        assert body["type"] == "doc"
        assert body["content"]
        for paragraph in body["content"]:
            assert paragraph["type"] == "paragraph"
            (text_node,) = paragraph["content"]
            assert text_node["type"] == "text"
            assert text_node["text"].strip()


def test_seed_enquiries_are_fictional_and_valid():
    for enquiry in seed.SEED_ENQUIRIES:
        assert enquiry["status"] in {"new", "contacted", "closed", "spam"}
        assert enquiry["email"].endswith("@example.com")


def test_seed_legal_pages_include_privacy_policy():
    legal = {p["slug"] for p in seed.SEED_PAGES if p.get("is_legal")}

    assert {"privacy-policy", "terms"} <= legal


def test_seed_images_have_alt_text():
    for image in seed.SEED_IMAGES:
        assert image["alt_text"].strip()


def test_seed_photos_exist_and_pass_media_validation():
    for image in seed.SEED_IMAGES:
        content = seed.seed_photo(image["filename"])

        assert validate_file_magic_bytes(content, "image/jpeg"), image["filename"]
        _, width, height = media_service.process_image(content, "image/jpeg")
        assert (width, height) == (1200, 800), image["filename"]


def test_every_gallery_photo_has_a_caption():
    for page in seed.SEED_PAGES:
        for filename in page.get("gallery", []):
            assert seed.IMAGE_CAPTIONS.get(filename, "").strip(), filename


@pytest.mark.asyncio
async def test_seed_media_reuses_existing_images_without_uploading():
    existing = MagicMock(alt_text="Edited by an admin")
    with (
        patch.object(seed, "_get_by", new_callable=AsyncMock, return_value=existing),
        patch.object(seed.media_service, "create_media", new_callable=AsyncMock) as mock_create,
        patch.object(seed.media_service, "upload_file_to_s3", new_callable=AsyncMock) as mock_put,
    ):
        images, added = await seed.seed_media(AsyncMock())

    assert added == 0
    mock_create.assert_not_awaited()
    mock_put.assert_not_awaited()
    assert existing.alt_text == "Edited by an admin"
    assert set(images) == {i["filename"] for i in seed.SEED_IMAGES}


@pytest.mark.asyncio
async def test_seed_media_swaps_old_placeholders_for_photos_in_place():
    spec = seed.SEED_IMAGES[0]
    old_rows = [
        MagicMock(key=f"uploads/old-{n}.jpg", alt_text="Placeholder image: IVF")
        for n in range(len(seed.SEED_IMAGES))
    ]
    with (
        patch.object(seed, "_get_by", new_callable=AsyncMock, side_effect=old_rows),
        patch.object(seed.media_service, "create_media", new_callable=AsyncMock) as mock_create,
        patch.object(seed.media_service, "upload_file_to_s3", new_callable=AsyncMock) as mock_put,
    ):
        images, added = await seed.seed_media(AsyncMock())

    assert added == len(seed.SEED_IMAGES)
    mock_create.assert_not_awaited()
    content, key, content_type = mock_put.await_args_list[0].args
    assert (key, content_type) == ("uploads/old-0.jpg", "image/jpeg")
    assert validate_file_magic_bytes(content, "image/jpeg")
    first = images[spec["filename"]]
    assert first is old_rows[0]
    assert first.alt_text == spec["alt_text"]
    assert (first.width, first.height) == (1200, 800)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("alt_text", "swapped"), [("previous", True), ("Edited by an admin", False)]
)
async def test_seed_media_swaps_a_replaced_seed_photo_but_not_an_admin_edit(alt_text, swapped):
    spec = next(i for i in seed.SEED_IMAGES if "replaces" in i)
    row = MagicMock(
        key="uploads/ivf.jpg", alt_text=spec["replaces"] if alt_text == "previous" else alt_text
    )
    rows = {spec["filename"]: row}
    with (
        patch.object(
            seed,
            "_get_by",
            new_callable=AsyncMock,
            side_effect=lambda db, model, filename: rows.get(filename, MagicMock(alt_text="Kept")),
        ),
        patch.object(seed.media_service, "upload_file_to_s3", new_callable=AsyncMock) as mock_put,
    ):
        await seed.seed_media(AsyncMock())

    if swapped:  # the new photo goes into the same row and storage key
        assert [c.args[1] for c in mock_put.await_args_list] == ["uploads/ivf.jpg"]
        assert row.alt_text == spec["alt_text"]
    else:
        mock_put.assert_not_awaited()
        assert row.alt_text == "Edited by an admin"


def test_treatment_photos_are_1200x800_jpegs_without_exif():
    for spec in seed.SEED_IMAGES:
        if "replaces" in spec:
            photo = Image.open(seed.SEED_PHOTOS_DIR / spec["filename"])
            assert (photo.format, photo.size, len(photo.getexif())) == ("JPEG", (1200, 800), 0)


@pytest.mark.asyncio
async def test_seed_media_uploads_missing_images_through_media_service():
    with (
        patch.object(seed, "_get_by", new_callable=AsyncMock, return_value=None),
        patch.object(seed.media_service, "create_media", new_callable=AsyncMock) as mock_create,
    ):
        _, added = await seed.seed_media(AsyncMock())

    assert added == len(seed.SEED_IMAGES)
    upload = mock_create.await_args_list[0].args[1]
    assert upload.content_type == "image/jpeg"
    assert mock_create.await_args_list[0].kwargs["alt_text"] == seed.SEED_IMAGES[0]["alt_text"]


@pytest.mark.asyncio
async def test_seeders_add_nothing_when_rows_already_exist():
    db = AsyncMock()
    db.add = MagicMock()
    images = {i["filename"]: MagicMock() for i in seed.SEED_IMAGES}
    facility = next(p for p in seed.SEED_PAGES if p["slug"] == "facility")
    db.execute.return_value = _filenames_result(facility["gallery"])  # already up to date

    with patch.object(seed, "_get_by", new_callable=AsyncMock, return_value=MagicMock()):
        added = (
            await seed.seed_treatments(db, images)
            + await seed.seed_pages(db, images)
            + await seed.seed_stories(db, images)
            + await seed.seed_enquiries(db)
            + await seed.seed_slug_redirects(db)
        )

    assert added == 0
    db.add.assert_not_called()


def _filenames_result(filenames: list[str]) -> MagicMock:
    result = MagicMock()
    result.scalars.return_value = iter(filenames)
    return result


@pytest.mark.asyncio
async def test_old_seed_facility_gallery_is_rebuilt_in_the_new_order():
    facility = next(p for p in seed.SEED_PAGES if p["slug"] == "facility")
    db = AsyncMock()
    db.execute.side_effect = [_filenames_result(facility["old_galleries"][-1]), MagicMock()]

    await seed._clear_old_seed_gallery(db, MagicMock(), facility["old_galleries"])

    assert db.execute.await_count == 2  # read the gallery, then delete it
    assert "DELETE FROM media_attachments" in str(db.execute.await_args_list[1].args[0])


@pytest.mark.asyncio
async def test_gallery_changed_by_an_admin_is_left_alone():
    facility = next(p for p in seed.SEED_PAGES if p["slug"] == "facility")
    db = AsyncMock()
    db.execute.return_value = _filenames_result(["seed-facility-lab.jpg", "my-own-photo.jpg"])

    await seed._clear_old_seed_gallery(db, MagicMock(), facility["old_galleries"])

    assert db.execute.await_count == 1  # only read, nothing deleted


@pytest.mark.asyncio
async def test_seed_pages_adds_privacy_version_and_galleries():
    db = AsyncMock()
    db.add = MagicMock()
    images = {i["filename"]: MagicMock() for i in seed.SEED_IMAGES}

    with patch.object(seed, "_get_by", new_callable=AsyncMock, return_value=None):
        added = await seed.seed_pages(db, images)

    added_types = [type(call.args[0]).__name__ for call in db.add.call_args_list]
    gallery_size = sum(len(p.get("gallery", [])) for p in seed.SEED_PAGES)
    assert added_types.count("Page") == len(seed.SEED_PAGES)
    assert added_types.count("PageVersion") == 1
    assert added_types.count("MediaAttachment") == gallery_size
    assert added == len(seed.SEED_PAGES) + 1 + gallery_size
    captions = [
        c.args[0].caption
        for c in db.add.call_args_list
        if type(c.args[0]).__name__ == "MediaAttachment"
    ]
    assert "Our centre" in captions
