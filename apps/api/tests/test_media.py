import io
import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, call, patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image, ImageOps
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import DBAPIError, IntegrityError

from app.core.auth import get_current_user
from app.core.database import get_db
from app.main import app
from app.models.media import Media, MediaAttachment
from app.models.user import User
from app.services.media import (
    MAX_FILE_SIZE,
    MAX_IMAGE_DIMENSION,
    MAX_IMAGE_PIXELS,
    TOO_LARGE,
    MediaService,
    _in_use_message,
    check_image,
    media_service,
    validate_file_magic_bytes,
)


def create_test_image(
    width: int = 100,
    height: int = 100,
    image_format: str = "JPEG",
    include_exif: bool = False,
) -> bytes:
    """Helper to generate in-memory synthetic image bytes."""
    img = Image.new("RGB", (width, height), color=(255, 0, 0))
    buffer = io.BytesIO()

    if include_exif:
        exif = img.getexif()
        # EXIF Tag 0x0112 is Orientation (1 = top-left, 3 = bottom-right, etc.)
        exif[0x0112] = 3
        img.save(buffer, format=image_format, exif=exif)
    else:
        img.save(buffer, format=image_format)

    return buffer.getvalue()


# ------------------------------------------------------------------------------
# 1. Unit Tests for Image Processing & Security Validation
# ------------------------------------------------------------------------------


def test_validate_file_magic_bytes():
    """Verify magic bytes detection prevents MIME-type spoofing."""
    jpeg_bytes = create_test_image(image_format="JPEG")
    png_bytes = create_test_image(image_format="PNG")
    pdf_bytes = b"%PDF-1.7 sample document"
    fake_script = b"<script>alert(1)</script>"

    assert validate_file_magic_bytes(jpeg_bytes, "image/jpeg") is True
    assert validate_file_magic_bytes(png_bytes, "image/png") is True
    assert validate_file_magic_bytes(pdf_bytes, "application/pdf") is True

    # Spoofed attempts must fail
    assert validate_file_magic_bytes(fake_script, "image/jpeg") is False
    assert validate_file_magic_bytes(fake_script, "application/pdf") is False
    assert validate_file_magic_bytes(jpeg_bytes, "application/pdf") is False


def test_process_image_strips_exif():
    """Verify that EXIF metadata is stripped from processed images."""
    raw_with_exif = create_test_image(include_exif=True)

    # Confirm raw image has EXIF
    with Image.open(io.BytesIO(raw_with_exif)) as raw_img:
        assert bool(raw_img.getexif()) is True

    # Process through media service
    clean_bytes, width, height = media_service.process_image(raw_with_exif, "image/jpeg")

    # Confirm processed image has no EXIF
    with Image.open(io.BytesIO(clean_bytes)) as clean_img:
        assert bool(clean_img.getexif()) is False
        assert width == 100
        assert height == 100


@pytest.mark.parametrize(
    ("fmt", "mime"), [("JPEG", "image/jpeg"), ("PNG", "image/png"), ("WEBP", "image/webp")]
)
def test_gps_and_camera_details_are_removed_in_every_format(fmt, mime):
    """A phone photo's location and camera details are gone after upload, in each format we save, and its orientation tag has been applied to the pixels (spec: EXIF stripping)."""
    exif = Image.Exif()
    exif[0x0112] = 6  # Orientation: rotate 90°, so a 120×80 photo becomes 80×120
    exif[0x010F] = "PhoneMaker"  # camera make
    exif[0x8825] = {1: "N", 2: (28.0, 35.0, 0.0), 3: "E", 4: (77.0, 19.0, 0.0)}  # GPS: Noida
    original = io.BytesIO()
    Image.new("RGB", (120, 80), "red").save(original, format=fmt, exif=exif)

    clean_bytes, width, height = media_service.process_image(original.getvalue(), mime)

    assert (width, height) == (80, 120)
    with Image.open(io.BytesIO(clean_bytes)) as clean:
        assert clean.format == fmt
        assert not clean.getexif()
        assert "exif" not in clean.info


def test_process_image_caps_large_dimensions():
    """Verify that images larger than MAX_IMAGE_DIMENSION are proportionally downscaled."""
    large_image = create_test_image(width=3000, height=1500)
    _clean_bytes, width, height = media_service.process_image(large_image, "image/jpeg")

    assert width == MAX_IMAGE_DIMENSION
    assert height == int(1500 * (MAX_IMAGE_DIMENSION / 3000))


def test_a_damaged_image_gets_a_plain_message():
    """Staff see a plain message, never Pillow's technical text (BUG-32)."""
    with pytest.raises(HTTPException) as exc_info:
        media_service.process_image(b"\xff\xd8\xff" + b"junk" * 50, "image/jpeg")
    assert exc_info.value.status_code == 400
    assert exc_info.value.detail == "This file is damaged or isn't a real image."


def blank_png(width: int, height: int) -> bytes:
    """A large black-and-white PNG: a small file, however many pixels it has."""
    buffer = io.BytesIO()
    Image.new("1", (width, height)).save(buffer, format="PNG")
    return buffer.getvalue()


def test_an_image_of_exactly_50_megapixels_is_accepted():
    _clean, width, height = media_service.process_image(blank_png(10_000, 5_000), "image/png")
    assert (width, height) == (MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION // 2)


def test_an_image_just_over_50_megapixels_is_refused_before_decoding():
    """BUG-31: refused from its size alone; Pillow's own limit stays as a second safety net."""
    with (
        patch.object(ImageOps, "exif_transpose") as decode,
        pytest.raises(HTTPException) as exc_info,
    ):
        media_service.process_image(blank_png(10_000, 5_001), "image/png")
    assert exc_info.value.status_code == 400
    assert exc_info.value.detail == TOO_LARGE
    decode.assert_not_called()
    assert Image.MAX_IMAGE_PIXELS == MAX_IMAGE_PIXELS == 50_000_000


def test_pillows_own_size_check_gives_the_same_clear_message():
    with (
        patch.object(Image, "open", side_effect=Image.DecompressionBombError("too big")),
        pytest.raises(HTTPException) as exc_info,
    ):
        media_service.process_image(b"any image", "image/png")
    assert exc_info.value.status_code == 400
    assert exc_info.value.detail == TOO_LARGE


@pytest.mark.asyncio
async def test_create_media_requires_alt_text_for_images():
    """Verify that alt_text is required for image uploads as per ARCHITECTURE.md."""
    mock_file = AsyncMock()
    mock_file.read.side_effect = [create_test_image(), b""]
    mock_file.content_type = "image/jpeg"

    mock_db = AsyncMock()
    mock_db.add = MagicMock()

    with pytest.raises(HTTPException) as exc_info:
        await media_service.create_media(
            db=mock_db,
            file=mock_file,
            alt_text="",  # Empty alt_text
        )
    assert exc_info.value.status_code == 422
    assert "alt_text is required" in exc_info.value.detail


@pytest.mark.asyncio
async def test_create_media_rejects_spoofed_mime_type():
    """Verify that spoofed files whose magic bytes don't match are rejected with 400."""
    mock_file = AsyncMock()
    # Content is plain text/HTML, but claimed to be image/jpeg
    mock_file.read.side_effect = [b"<html><script>malicious()</script></html>", b""]
    mock_file.content_type = "image/jpeg"

    mock_db = AsyncMock()
    mock_db.add = MagicMock()

    with pytest.raises(HTTPException) as exc_info:
        await media_service.create_media(
            db=mock_db,
            file=mock_file,
            alt_text="Malicious file attempt",
        )
    assert exc_info.value.status_code == 400
    assert "does not match declared image type" in exc_info.value.detail


@pytest.mark.asyncio
async def test_create_media_rejects_unsupported_mime_type():
    """Verify that unsupported MIME types (e.g. text/plain or executable) are rejected."""
    mock_file = AsyncMock()
    mock_file.read.side_effect = [b"Plain text file", b""]
    mock_file.content_type = "text/plain"

    mock_db = AsyncMock()
    mock_db.add = MagicMock()

    with pytest.raises(HTTPException) as exc_info:
        await media_service.create_media(
            db=mock_db,
            file=mock_file,
            alt_text="Some text",
        )
    assert exc_info.value.status_code == 400
    assert "Unsupported file type" in exc_info.value.detail


@pytest.mark.asyncio
async def test_create_media_rejects_files_exceeding_size_cap():
    """Verify that files exceeding the MAX_FILE_SIZE limit are rejected with 400 without OOM."""
    mock_file = AsyncMock()
    # Stream chunks that exceed MAX_FILE_SIZE
    chunk_1 = b"0" * (MAX_FILE_SIZE - 100)
    chunk_2 = b"0" * 200
    mock_file.read.side_effect = [chunk_1, chunk_2]
    mock_file.content_type = "image/jpeg"

    mock_db = AsyncMock()
    mock_db.add = MagicMock()

    with pytest.raises(HTTPException) as exc_info:
        await media_service.create_media(
            db=mock_db,
            file=mock_file,
            alt_text="Too big",
        )
    assert exc_info.value.status_code == 400
    assert "File size exceeds maximum allowed limit" in exc_info.value.detail


@pytest.mark.asyncio
async def test_create_media_pdf_document_success():
    """Verify that valid PDF documents are uploaded with kind='document' and safe extension."""
    pdf_bytes = b"%PDF-1.4 valid pdf content"
    mock_file = AsyncMock()
    mock_file.read.side_effect = [pdf_bytes, b""]
    mock_file.content_type = "application/pdf"
    mock_file.filename = "report.pdf"

    mock_db = AsyncMock()
    mock_db.add = MagicMock()

    with patch.object(MediaService, "upload_file_to_s3", new_callable=AsyncMock) as mock_s3:
        media = await media_service.create_media(
            db=mock_db,
            file=mock_file,
            alt_text=None,
        )

        assert media.kind == "document"
        assert media.mime_type == "application/pdf"
        assert media.width is None
        assert media.height is None
        assert media.key.endswith(".pdf")
        mock_s3.assert_awaited_once()


# ------------------------------------------------------------------------------
# 2. Integration / API Route Tests & Deletion Safety
# ------------------------------------------------------------------------------


def make_user(role: str = "admin") -> User:
    now = datetime.now(UTC)
    return User(
        id=uuid.uuid4(),
        email=f"{role}@matsalya.com",
        hashed_password="hashed_secret",
        role=role,
        is_active=True,
        created_at=now,
        updated_at=now,
    )


@pytest.fixture
def admin():
    """Logs in a fake admin for API tests; the real role check in require_admin still runs."""
    user = make_user()
    app.dependency_overrides[get_current_user] = lambda: user
    yield user
    app.dependency_overrides.clear()


ANY_ID = uuid.uuid4()
MEDIA_ROUTES = [
    ("POST", "/api/v1/media/upload"),
    ("GET", "/api/v1/media"),
    ("POST", "/api/v1/media/attachments"),
    ("GET", f"/api/v1/media/attachments?entity_type=page&entity_id={ANY_ID}"),
    ("DELETE", f"/api/v1/media/attachments/{ANY_ID}"),
    ("GET", f"/api/v1/media/{ANY_ID}"),
    ("DELETE", f"/api/v1/media/{ANY_ID}"),
]


@pytest.mark.parametrize(("method", "url"), MEDIA_ROUTES)
def test_api_media_routes_reject_anonymous_requests(method, url):
    app.dependency_overrides[get_db] = lambda: AsyncMock()
    try:
        response = TestClient(app).request(method, url)
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401


@pytest.mark.parametrize(("method", "url"), MEDIA_ROUTES)
def test_api_media_routes_reject_roles_without_media_access(method, url):
    app.dependency_overrides[get_db] = lambda: AsyncMock()
    app.dependency_overrides[get_current_user] = lambda: make_user(role="enquiry_handler")
    try:
        response = TestClient(app).request(method, url)
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403


def test_api_upload_image_success(admin):
    """Test POST /api/v1/media/upload successfully uploads image and returns envelope."""
    test_bytes = create_test_image(width=200, height=150)

    mock_db = AsyncMock()
    mock_db.add = MagicMock()

    with (
        patch.object(MediaService, "upload_file_to_s3", new_callable=AsyncMock) as mock_s3,
        patch("app.api.v1.media.get_db", return_value=mock_db),
    ):
        app.dependency_overrides[get_db] = lambda: mock_db

        client = TestClient(app)
        response = client.post(
            "/api/v1/media/upload",
            files={"file": ("test.jpg", test_bytes, "image/jpeg")},
            data={"alt_text": "A test medical ultrasound image"},
        )

        app.dependency_overrides.clear()

        assert response.status_code == 201
        data = response.json()["data"]
        assert data["filename"] == "test.jpg"
        assert data["mime_type"] == "image/jpeg"
        assert data["kind"] == "image"
        assert data["alt_text"] == "A test medical ultrasound image"
        assert data["width"] == 200
        assert data["height"] == 150
        assert "uploads/" in data["key"]
        assert data["key"].endswith(".jpg")
        assert data["uploaded_by"] == str(admin.id)  # records who uploaded it
        mock_s3.assert_awaited_once()


def empty_db() -> AsyncMock:
    """A fake database that finds nothing."""
    db = AsyncMock()
    db.add = MagicMock()
    db.scalars.return_value = []
    db.scalar.return_value = 0
    db.execute.return_value = []
    return db


def upload(alt_text: str):
    files = {"file": ("photo.jpg", create_test_image(), "image/jpeg")}
    client = TestClient(app, raise_server_exceptions=False)
    return client.post("/api/v1/media/upload", files=files, data={"alt_text": alt_text})


@pytest.mark.parametrize(("length", "expected"), [(500, 201), (501, 422)])
def test_the_description_is_limited_to_500_characters(admin, length, expected):
    """BUG-30: a longer description is refused before anything is stored."""
    app.dependency_overrides[get_db] = empty_db
    with patch.object(MediaService, "upload_file_to_s3", new_callable=AsyncMock) as store:
        response = upload("a" * length)
    assert response.status_code == expected
    assert store.await_count == (1 if expected == 201 else 0)
    if expected == 422:
        assert response.json()["detail"] == (
            "The description is too long. Please use 500 characters or fewer."
        )


class DriverError(Exception):
    def __init__(self, sqlstate: str):
        super().__init__(f"database error {sqlstate}")
        self.sqlstate = sqlstate


@pytest.mark.parametrize(
    ("sqlstate", "expected", "message"),
    [
        ("08006", 503, "The file was not saved. Please try again."),  # e.g. the connection broke
        ("22021", 422, "null character"),  # bad input stays the shared 422
    ],
)
def test_a_failed_save_removes_the_stored_file_and_answers_clearly(
    admin, sqlstate, expected, message
):
    """BUG-30: no 500 and no file left in storage without a record."""
    db = empty_db()
    db.commit.side_effect = DBAPIError("INSERT ...", {}, DriverError(sqlstate))
    app.dependency_overrides[get_db] = lambda: db
    with (
        patch.object(MediaService, "upload_file_to_s3", new_callable=AsyncMock) as store,
        patch.object(MediaService, "delete_file_from_s3", new_callable=AsyncMock) as remove,
    ):
        response = upload("Clinic")
    assert response.status_code == expected
    assert message in response.json()["detail"]
    db.rollback.assert_awaited_once()
    remove.assert_awaited_once_with(store.await_args.args[1])  # the key it was stored under


def test_api_list_media(admin):
    """Test GET /api/v1/media returns paginated media list with envelope."""
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    fake_id = uuid.uuid4()
    fake_media = Media(
        id=fake_id,
        filename="test.png",
        url="http://localhost:9000/matsalya-media/uploads/test.png",
        key="uploads/test.png",
        kind="image",
        alt_text="Sample image",
        mime_type="image/png",
        size=1024,
        width=100,
        height=100,
        created_at=datetime.now(UTC),
    )

    with patch.object(
        MediaService, "list_media", new_callable=AsyncMock, return_value=([fake_media], 1)
    ):
        app.dependency_overrides[get_db] = lambda: mock_db
        client = TestClient(app)

        response = client.get("/api/v1/media?page=1&page_size=20")
        app.dependency_overrides.clear()

        assert response.status_code == 200
        payload = response.json()
        assert len(payload["data"]) == 1
        assert payload["data"][0]["id"] == str(fake_id)
        assert payload["meta"]["total"] == 1
        assert payload["meta"]["page"] == 1


def test_api_delete_media_blocked_when_referenced(admin):
    """Test DELETE /api/v1/media/{id} returns 409 Conflict if media is attached to content."""
    fake_id = uuid.uuid4()
    mock_db = AsyncMock()
    mock_db.add = MagicMock()

    with patch.object(
        MediaService,
        "delete_media",
        side_effect=HTTPException(
            status_code=409, detail="Cannot delete media: it is currently attached."
        ),
    ):
        app.dependency_overrides[get_db] = lambda: mock_db
        client = TestClient(app)

        response = client.delete(f"/api/v1/media/{fake_id}")
        app.dependency_overrides.clear()

        assert response.status_code == 409
        assert "Cannot delete media" in response.json()["detail"]


def test_api_list_attachments_not_captured_by_media_id_route(admin):
    """Test GET /api/v1/media/attachments reaches list_attachments, not GET /{media_id}."""
    entity_id = uuid.uuid4()
    mock_db = AsyncMock()

    with patch.object(
        MediaService, "list_attachments", new_callable=AsyncMock, return_value=[]
    ) as mock_list:
        app.dependency_overrides[get_db] = lambda: mock_db
        client = TestClient(app)

        response = client.get(
            f"/api/v1/media/attachments?entity_type=page&entity_id={entity_id}&category=gallery"
        )
        app.dependency_overrides.clear()

        assert response.status_code == 200
        assert response.json()["data"] == []
        mock_list.assert_awaited_once_with(
            db=mock_db, entity_type="page", entity_id=entity_id, category="gallery"
        )


MEDIA_ID = uuid.UUID(int=7)
IMAGE_ONLY = "Please choose an image from the media library."


def library_file(kind: str = "image") -> Media:
    return Media(
        id=MEDIA_ID,
        filename="photo.jpg",
        url=f"http://localhost:9000/matsalya-media/uploads/{MEDIA_ID}.jpg",
        key=f"uploads/{MEDIA_ID}.jpg",
        kind=kind,
        mime_type="image/jpeg" if kind == "image" else "application/pdf",
        size=1024,
        created_at=datetime.now(UTC),
    )


def used_in(*places: str):
    return patch.object(
        MediaService, "find_uses", new_callable=AsyncMock, return_value=list(places)
    )


def storage():
    return patch.object(MediaService, "delete_file_from_s3", new_callable=AsyncMock)


def as_sql(statement) -> str:
    """The statement as Postgres runs it, on one line."""
    compiled = statement.compile(
        dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}
    )
    return " ".join(str(compiled).split())


def mentions(table: str) -> str:
    return f"CAST(to_jsonb({table}) AS TEXT) LIKE '%%' || '{MEDIA_ID}' || '%%'"


@pytest.mark.asyncio
async def test_delete_media_transactional_safety_integrity_error():
    """Two admins at once: if the database still refuses the delete, it's a 409 and the stored
    file is kept."""
    db = empty_db()
    db.get.return_value = library_file()
    db.commit.side_effect = IntegrityError("FK violation", orig=Exception("FK"), params={})

    with used_in(), storage() as remove, pytest.raises(HTTPException) as exc_info:
        await media_service.delete_media(db=db, media_id=MEDIA_ID)

    assert exc_info.value.status_code == 409
    assert "referenced by other content" in exc_info.value.detail
    remove.assert_not_called()


@pytest.mark.asyncio
async def test_delete_media_blocked_when_referenced_by_treatment():
    """BUG-28/29: refused with a message naming where it's used; nothing is deleted."""
    db = empty_db()
    db.get.return_value = library_file()

    with used_in("Treatment 'IVF'"), storage() as remove, pytest.raises(HTTPException) as exc_info:
        await media_service.delete_media(db=db, media_id=MEDIA_ID)

    assert exc_info.value.status_code == 409
    assert exc_info.value.detail == (
        "This file is still used in: Treatment 'IVF'. Remove it from there first."
    )
    db.delete.assert_not_called()
    db.commit.assert_not_called()
    remove.assert_not_called()


@pytest.mark.asyncio
async def test_deleting_an_unused_file_clears_leftovers_on_deleted_content_then_storage():
    """Links left on deleted content are cleared (only there), and the database is committed
    before the stored file is removed."""
    db = empty_db()
    media = library_file()
    db.get.return_value = media
    steps = MagicMock()
    db.commit.side_effect = steps.commit

    with used_in(), storage() as remove:
        remove.side_effect = steps.remove_file
        await media_service.delete_media(db=db, media_id=MEDIA_ID)

    statements = [as_sql(c.args[0]) for c in db.execute.await_args_list]
    links = [
        ("treatments", "featured_media_id"),
        ("success_stories", "featured_media_id"),
        ("blog_posts", "cover_media_id"),
    ]
    for (table, column), sql in zip(links, statements[:3], strict=True):
        assert sql.startswith(f"UPDATE {table} SET {column}=NULL")
        assert f"{table}.{column} = '{MEDIA_ID}' AND {table}.deleted_at IS NOT NULL" in sql
    assert statements[3] == (
        f"DELETE FROM media_attachments WHERE media_attachments.media_id = '{MEDIA_ID}' AND "
        "media_attachments.entity_id IN (SELECT pages.id FROM pages WHERE pages.deleted_at IS NOT NULL)"
    )
    db.delete.assert_awaited_once_with(media)
    assert steps.mock_calls == [call.commit(), call.remove_file(media.key)]


@pytest.mark.asyncio
async def test_the_search_reads_whole_rows_of_live_content():
    """BUG-28/29: each row is searched as JSON text for the file's id. That finds it in an image
    column (cover, main image), in a picture's address inside article text ("uploads/<id>.png")
    and in unpublished edits (a main image chosen only in pending_changes). Deleted rows are
    skipped, so a file used only by deleted items can be deleted."""
    db = empty_db()
    await media_service.find_uses(db, MEDIA_ID)

    searches = [as_sql(c.args[0]) for c in db.scalars.await_args_list[:4]]
    tables = ("treatments", "success_stories", "blog_posts", "pages")
    for table, sql in zip(tables, searches, strict=True):
        assert mentions(table) in sql
        assert f"{table}.deleted_at IS NULL" in sql


@pytest.mark.asyncio
async def test_galleries_and_page_versions_count_only_for_live_pages_and_settings_are_searched():
    db = empty_db()
    await media_service.find_uses(db, MEDIA_ID)

    gallery = as_sql(db.scalars.await_args_list[4].args[0])
    assert "media_attachments.entity_type = 'page'" in gallery
    assert "pages.deleted_at IS NULL" in gallery
    versions = as_sql(db.execute.await_args.args[0])
    assert mentions("page_versions") in versions
    assert "pages.deleted_at IS NULL" in versions
    # Logo, favicon, accreditations and every other settings field
    assert mentions("site_settings") in as_sql(db.scalar.await_args_list[1].args[0])


@pytest.mark.asyncio
async def test_each_place_is_named():
    db = empty_db()
    db.scalars.side_effect = [["IVF"], [], ["IVF basics"], ["About"], ["Facility"]]
    db.scalar.side_effect = [1, 1]  # one attachment that isn't a page gallery; settings match
    db.execute.return_value = [("Privacy policy", 2)]

    assert await media_service.find_uses(db, MEDIA_ID) == [
        "Treatment 'IVF'",
        "Blog post 'IVF basics'",
        "Page 'About'",
        "Gallery on 'Facility'",
        "Other attachment",
        "Page 'Privacy policy' version 2",
        "Site settings",
    ]


@pytest.mark.parametrize(("count", "ending"), [(5, "Page 5"), (7, "Page 5 and 2 more")])
def test_a_refused_delete_names_up_to_five_places(count, ending):
    message = _in_use_message([f"Page {n}" for n in range(1, count + 1)])
    assert message == (
        f"This file is still used in: Page 1, Page 2, Page 3, Page 4, {ending}. "
        "Remove it from there first."
    )


@pytest.mark.asyncio
async def test_check_image_does_nothing_when_no_picture_is_chosen():
    db = empty_db()
    await check_image(db, None)
    db.get.assert_not_called()


@pytest.mark.asyncio
@pytest.mark.parametrize(("found", "refused"), [("image", False), ("document", True), (None, True)])
async def test_check_image_only_lets_library_images_through(found, refused):
    """A picture spot refuses a PDF and a file that doesn't exist; an image passes."""
    db = empty_db()
    db.get.return_value = library_file(found) if found else None

    if not refused:
        await check_image(db, MEDIA_ID)
        return
    with pytest.raises(HTTPException) as exc_info:
        await check_image(db, MEDIA_ID)
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail == IMAGE_ONLY


@pytest.mark.asyncio
async def test_the_library_count_is_the_number_of_places():
    db = empty_db()
    db.get.return_value = library_file()
    with used_in("Treatment 'IVF'", "Blog post 'IVF basics'", "Site settings"):
        media = await media_service.get_media_by_id(db, MEDIA_ID)
    assert media.reference_count == 3


@pytest.mark.asyncio
async def test_upload_file_to_s3_recovers_from_no_such_bucket():
    """Verify that upload_file_to_s3 auto-creates the bucket when NoSuchBucket is encountered."""
    from botocore.exceptions import ClientError

    mock_client = AsyncMock()
    # First put_object fails with NoSuchBucket, create_bucket succeeds, second put_object succeeds
    no_such_bucket_err = ClientError(
        error_response={
            "Error": {"Code": "NoSuchBucket", "Message": "The specified bucket does not exist"}
        },
        operation_name="PutObject",
    )
    mock_client.put_object.side_effect = [no_such_bucket_err, None]
    mock_client.create_bucket.return_value = None

    class MockContextManager:
        async def __aenter__(self):
            return mock_client

        async def __aexit__(self, exc_type, exc_val, exc_tb):
            return None

    with patch.object(media_service.session, "client", return_value=MockContextManager()):
        await media_service.upload_file_to_s3(
            b"test file content", "uploads/test.jpg", "image/jpeg"
        )

    assert mock_client.create_bucket.call_count == 1
    assert mock_client.put_object.call_count == 2


@pytest.mark.asyncio
async def test_create_and_delete_attachment_lifecycle():
    """
    Verify attachment lifecycle:
      1. create_attachment links media to entity
      2. delete_attachment detaches the media link locally
      3. Neither modifies the underlying S3 asset
    """
    from app.schemas.media import MediaAttachmentCreate

    fake_media_id = uuid.uuid4()
    fake_entity_id = uuid.uuid4()
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()
    mock_db.refresh = AsyncMock()
    mock_db.delete = AsyncMock()

    fake_media = Media(
        id=fake_media_id,
        filename="gallery1.jpg",
        url="http://localhost:9000/matsalya-media/uploads/gallery1.jpg",
        key="uploads/gallery1.jpg",
        kind="image",
        mime_type="image/jpeg",
        size=1024,
        created_at=datetime.now(UTC),
    )

    fake_created = MediaAttachment(
        id=uuid.uuid4(),
        media_id=fake_media_id,
        entity_type="treatment",
        entity_id=fake_entity_id,
        category="gallery",
        caption="Cleanroom setup",
        order=1,
    )
    mock_db.execute.return_value = MagicMock(scalar_one=MagicMock(return_value=fake_created))

    with patch.object(MediaService, "_get_or_404", new_callable=AsyncMock, return_value=fake_media):
        attachment_in = MediaAttachmentCreate(
            media_id=fake_media_id,
            entity_type="treatment",
            entity_id=fake_entity_id,
            category="gallery",
            caption="Cleanroom setup",
            order=1,
        )
        created = await media_service.create_attachment(db=mock_db, attachment_in=attachment_in)
        assert created.media_id == fake_media_id
        assert created.entity_type == "treatment"
        mock_db.add.assert_called_once()
        mock_db.commit.assert_called_once()

    # Now test delete_attachment (Local detach)
    fake_att_id = uuid.uuid4()
    fake_attachment = MagicMock()
    fake_attachment.id = fake_att_id

    mock_db.execute.return_value = MagicMock(
        scalar_one_or_none=MagicMock(return_value=fake_attachment)
    )
    await media_service.delete_attachment(db=mock_db, attachment_id=fake_att_id)
    mock_db.delete.assert_called_once_with(fake_attachment)


@pytest.mark.asyncio
async def test_list_media_populates_batched_reference_counts():
    id_a, id_b = uuid.uuid4(), uuid.uuid4()
    now = datetime.now(UTC)
    media_a = Media(
        id=id_a,
        filename="a.jpg",
        url="http://localhost/a.jpg",
        key="uploads/a.jpg",
        kind="image",
        alt_text="A",
        mime_type="image/jpeg",
        size=100,
        created_at=now,
    )
    media_b = Media(
        id=id_b,
        filename="b.jpg",
        url="http://localhost/b.jpg",
        key="uploads/b.jpg",
        kind="image",
        alt_text="B",
        mime_type="image/jpeg",
        size=100,
        created_at=now,
    )

    mock_db = AsyncMock()
    mock_db.execute.side_effect = [
        MagicMock(scalar_one=MagicMock(return_value=2)),  # count_query
        MagicMock(
            scalars=MagicMock(
                return_value=MagicMock(all=MagicMock(return_value=[media_a, media_b]))
            )
        ),
        [(id_a, 2)],  # gallery_counts
        [(id_b, 1)],  # other_counts
    ]
    # 4 CONTENT tables + PageVersion + SiteSettings = 6 scalars() calls
    mock_db.scalars.side_effect = [
        MagicMock(all=MagicMock(return_value=[f'{{"featured_media_id": "{id_a}"}}'])),  # Treatment
        MagicMock(all=MagicMock(return_value=[])),  # SuccessStory
        MagicMock(all=MagicMock(return_value=[])),  # BlogPost
        MagicMock(all=MagicMock(return_value=[])),  # Page
        MagicMock(all=MagicMock(return_value=[])),  # PageVersion
        MagicMock(all=MagicMock(return_value=[])),  # SiteSettings
    ]

    items, total = await media_service.list_media(db=mock_db, page=1, page_size=20)
    assert total == 2
    assert items[0].reference_count == 3  # 1 in Treatment + 2 in galleries
    assert items[1].reference_count == 1  # 1 in other attachments
