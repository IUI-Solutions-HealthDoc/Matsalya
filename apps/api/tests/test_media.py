import io
import uuid
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.exc import IntegrityError

from app.core.auth import get_current_user
from app.core.database import get_db
from app.main import app
from app.models.media import Media, MediaAttachment
from app.models.user import User
from app.services.media import (
    MAX_FILE_SIZE,
    MAX_IMAGE_DIMENSION,
    MediaService,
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


def test_process_image_invalid_content():
    """Verify that corrupted or invalid image content raises HTTP 400."""
    with pytest.raises(HTTPException) as exc_info:
        media_service.process_image(b"not-an-image-content", "image/jpeg")
    assert exc_info.value.status_code == 400
    assert "Invalid image file" in exc_info.value.detail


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


@pytest.mark.asyncio
async def test_delete_media_transactional_safety_integrity_error():
    """
    Verify that if database commit fails with IntegrityError (e.g. FK restriction),
    HTTP 409 is raised and S3 deletion is NEVER executed (preventing orphaned files).
    """
    fake_id = uuid.uuid4()
    fake_media = Media(
        id=fake_id,
        filename="test.jpg",
        url="http://localhost:9000/matsalya-media/uploads/test.jpg",
        key="uploads/test.jpg",
        kind="image",
        mime_type="image/jpeg",
        size=1024,
        created_at=datetime.now(UTC),
    )

    mock_db = AsyncMock()
    mock_db.delete = AsyncMock()
    # Simulate DB integrity error on commit
    mock_db.commit.side_effect = IntegrityError("FK violation", orig=Exception("FK"), params={})

    with (
        patch.object(
            MediaService, "get_media_by_id", new_callable=AsyncMock, return_value=fake_media
        ),
        patch.object(MediaService, "delete_file_from_s3", new_callable=AsyncMock) as mock_s3_delete,
    ):
        mock_scalar = MagicMock()
        mock_scalar.scalar_one.return_value = 0
        mock_db.execute.return_value = mock_scalar

        with pytest.raises(HTTPException) as exc_info:
            await media_service.delete_media(db=mock_db, media_id=fake_id)

        assert exc_info.value.status_code == 409
        assert "currently referenced by other content" in exc_info.value.detail
        # S3 delete MUST NOT have been called!
        mock_s3_delete.assert_not_called()


@pytest.mark.asyncio
async def test_delete_media_blocked_when_referenced_by_treatment():
    """Verify that if media is referenced as a Treatment featured_media_id, deletion is blocked with 409."""
    fake_id = uuid.uuid4()
    fake_media = Media(
        id=fake_id,
        filename="treatment-cover.jpg",
        url="http://localhost:9000/matsalya-media/uploads/treatment-cover.jpg",
        key="uploads/treatment-cover.jpg",
        kind="image",
        mime_type="image/jpeg",
        size=2048,
        created_at=datetime.now(UTC),
    )

    mock_db = AsyncMock()
    mock_db.delete = AsyncMock()

    with (
        patch.object(
            MediaService, "get_media_by_id", new_callable=AsyncMock, return_value=fake_media
        ),
        patch.object(MediaService, "delete_file_from_s3", new_callable=AsyncMock) as mock_s3_delete,
    ):
        # 1st query: MediaAttachment count = 0
        # 2nd query: SuccessStory count = 0
        # 3rd query: Treatment count = 1
        res1 = MagicMock()
        res1.scalar_one.return_value = 0
        res2 = MagicMock()
        res2.scalar_one.return_value = 0
        res3 = MagicMock()
        res3.scalar_one.return_value = 1
        mock_db.execute.side_effect = [res1, res2, res3]

        with pytest.raises(HTTPException) as exc_info:
            await media_service.delete_media(db=mock_db, media_id=fake_id)

        assert exc_info.value.status_code == 409
        assert "used as the featured image for a Treatment" in exc_info.value.detail
        mock_s3_delete.assert_not_called()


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

    with patch.object(
        MediaService, "get_media_by_id", new_callable=AsyncMock, return_value=fake_media
    ):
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
async def test_get_reference_count():
    """Verify that get_reference_count sums attachments, story, and treatment links."""
    fake_media_id = uuid.uuid4()
    mock_db = AsyncMock()

    res1 = MagicMock(scalar_one=MagicMock(return_value=2))  # 2 attachments
    res2 = MagicMock(scalar_one=MagicMock(return_value=1))  # 1 story
    res3 = MagicMock(scalar_one=MagicMock(return_value=0))  # 0 treatments
    mock_db.execute.side_effect = [res1, res2, res3]

    ref_count = await media_service.get_reference_count(db=mock_db, media_id=fake_media_id)
    assert ref_count == 3
