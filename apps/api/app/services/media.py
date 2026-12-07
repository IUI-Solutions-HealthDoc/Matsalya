import io
import logging
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path

import aioboto3
from botocore.exceptions import BotoCoreError, ClientError
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps
from sqlalchemy import Text, cast, delete, func, select, update
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import like_pattern
from app.core.errors import has_null_character
from app.models.blog_post import BlogPost
from app.models.media import Media, MediaAttachment
from app.models.page import Page
from app.models.page_version import PageVersion
from app.models.site_settings import SiteSettings
from app.models.success_story import SuccessStory
from app.models.treatment import Treatment
from app.schemas.media import MediaAttachmentCreate

logger = logging.getLogger(__name__)

# ------------------------------------------------------------------------------
# Configuration & Security Constants
# ------------------------------------------------------------------------------
ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

ALLOWED_DOCUMENT_TYPES: dict[str, str] = {
    "application/pdf": ".pdf",
}

# 10 MB maximum file size limit
MAX_FILE_SIZE: int = 10 * 1024 * 1024
MAX_ALT_TEXT: int = 500  # the description column's size
# Downscale if width or height exceeds 2560px
MAX_IMAGE_DIMENSION: int = 2560
# Guard against image decompression bombs: images over 50 megapixels are refused before
# decoding. Pillow's own check is a second safety net (it only refuses above twice its limit).
MAX_IMAGE_PIXELS: int = 50_000_000
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS
TOO_LARGE = "Image is too large: the most allowed is 50 megapixels."

# Content that can use a library file, and the columns that link to one directly
CONTENT = (
    (Treatment, "Treatment"),
    (SuccessStory, "Success story"),
    (BlogPost, "Blog post"),
    (Page, "Page"),
)
IMAGE_LINKS = (Treatment.featured_media_id, SuccessStory.featured_media_id, BlogPost.cover_media_id)
MAX_NAMED_USES = 5


def _mentions(model, media_id: uuid.UUID):
    """The row, read as JSON text, contains the file's id: in an image column, in a picture's
    address inside article text ("uploads/<id>.png"), or in unpublished edits."""
    return cast(func.to_jsonb(model.__table__.table_valued()), Text).contains(str(media_id))


async def check_image(db: AsyncSession, media_id: uuid.UUID | None) -> None:
    """A picture spot (cover, main image, logo, favicon) holds an image from the library,
    never a PDF or a file that doesn't exist."""
    if media_id is None:
        return
    media = await db.get(Media, media_id)
    if media is None or media.kind != "image":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Please choose an image from the media library.",
        )


def _in_use_message(uses: list[str]) -> str:
    more = len(uses) - MAX_NAMED_USES
    names = ", ".join(uses[:MAX_NAMED_USES]) + (f" and {more} more" if more > 0 else "")
    return f"This file is still used in: {names}. Remove it from there first."


def validate_file_magic_bytes(content: bytes, mime_type: str) -> bool:
    """
    Validates binary header magic bytes to prevent MIME-type spoofing / malicious uploads.
    """
    if mime_type == "image/jpeg":
        return content.startswith(b"\xff\xd8\xff")
    if mime_type == "image/png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if mime_type == "image/webp":
        return len(content) >= 12 and content.startswith(b"RIFF") and content[8:12] == b"WEBP"
    if mime_type == "application/pdf":
        return content.startswith(b"%PDF-")
    return False


class MediaService:
    """
    Handles media processing, validation, EXIF stripping, and S3/MinIO/R2 storage.

    Compatible with:
      - Local Docker MinIO (http://localhost:9000)
      - Cloudflare R2 in Staging / Production
    """

    def __init__(self) -> None:
        self.session = aioboto3.Session()

    def _get_s3_client_args(self) -> dict:
        """
        Builds connection arguments for S3-compatible storage.
        Uses s3_endpoint from config (MinIO URL in Docker or Cloudflare R2 endpoint).
        Specifies region explicitly to avoid IMDS latency on non-AWS hosts.
        """
        return {
            "service_name": "s3",
            "endpoint_url": settings.s3_endpoint,
            "aws_access_key_id": settings.R2_ACCESS_KEY_ID,
            "aws_secret_access_key": settings.R2_SECRET_ACCESS_KEY,
            "region_name": "auto" if not settings.S3_ENDPOINT_URL else "us-east-1",
        }

    async def ensure_bucket_exists(self) -> None:
        """
        Ensures the configured media bucket exists.
        Primarily used in development/testing with MinIO to prevent NoSuchBucket errors.
        """
        try:
            async with self.session.client(**self._get_s3_client_args()) as s3:
                try:
                    await s3.head_bucket(Bucket=settings.R2_BUCKET_NAME)
                except ClientError as exc:
                    error_code = exc.response.get("Error", {}).get("Code")
                    if error_code in ("404", "NoSuchBucket"):
                        logger.info("Auto-creating bucket %s...", settings.R2_BUCKET_NAME)
                        await s3.create_bucket(Bucket=settings.R2_BUCKET_NAME)
        except (ClientError, BotoCoreError) as exc:
            logger.warning(
                "Could not verify or auto-create bucket %s: %s", settings.R2_BUCKET_NAME, exc
            )

    async def upload_file_to_s3(self, content: bytes, key: str, content_type: str) -> None:
        """Uploads raw bytes to S3/MinIO/Cloudflare R2 bucket with safe content headers."""
        disposition = "inline" if content_type.startswith("image/") else "attachment"
        try:
            async with self.session.client(**self._get_s3_client_args()) as s3:
                try:
                    await s3.put_object(
                        Bucket=settings.R2_BUCKET_NAME,
                        Key=key,
                        Body=content,
                        ContentType=content_type,
                        ContentDisposition=disposition,
                    )
                except ClientError as exc:
                    error_code = exc.response.get("Error", {}).get("Code")
                    if error_code in ("404", "NoSuchBucket"):
                        logger.warning(
                            "Bucket %s not found. Auto-creating bucket and retrying upload...",
                            settings.R2_BUCKET_NAME,
                        )
                        await s3.create_bucket(Bucket=settings.R2_BUCKET_NAME)
                        await s3.put_object(
                            Bucket=settings.R2_BUCKET_NAME,
                            Key=key,
                            Body=content,
                            ContentType=content_type,
                            ContentDisposition=disposition,
                        )
                    else:
                        raise
        except (ClientError, BotoCoreError) as exc:
            logger.error("Failed to upload object to S3 (%s): %s", key, exc)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Storage service error: {exc!s}",
            ) from exc

    async def delete_file_from_s3(self, key: str) -> None:
        """Deletes an object from S3/MinIO/Cloudflare R2 bucket."""
        try:
            async with self.session.client(**self._get_s3_client_args()) as s3:
                await s3.delete_object(
                    Bucket=settings.R2_BUCKET_NAME,
                    Key=key,
                )
        except (ClientError, BotoCoreError) as exc:
            logger.warning("Failed to delete S3 key %s: %s", key, exc)

    def process_image(self, raw_bytes: bytes, mime_type: str) -> tuple[bytes, int, int]:
        """
        Processes an uploaded image:
          1. Auto-orients image based on EXIF orientation tag.
          2. Strips all EXIF metadata for patient/clinic privacy.
          3. Caps excessive dimensions (resizes down if > MAX_IMAGE_DIMENSION).
          4. Returns clean bytes, width, height.
        """
        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                # The size is known from the file header, before the picture is decoded
                if img.width * img.height > MAX_IMAGE_PIXELS:
                    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=TOO_LARGE)
                # Auto-orient based on EXIF metadata (e.g. mobile phone photos)
                img = ImageOps.exif_transpose(img)

                # Cap dimensions if excessively large
                width, height = img.size
                if width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION:
                    img.thumbnail(
                        (MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION), Image.Resampling.LANCZOS
                    )
                    width, height = img.size

                # Determine output format
                save_format = img.format or "JPEG"
                if mime_type == "image/png":
                    save_format = "PNG"
                elif mime_type == "image/webp":
                    save_format = "WEBP"
                else:
                    save_format = "JPEG"
                    if img.mode in ("RGBA", "P"):
                        img = img.convert("RGB")

                # Save without EXIF dict to strip metadata
                output_buffer = io.BytesIO()
                if save_format == "JPEG":
                    img.save(output_buffer, format=save_format, quality=85, optimize=True)
                elif save_format == "WEBP":
                    img.save(output_buffer, format=save_format, quality=85, method=4)
                else:
                    img.save(output_buffer, format=save_format, optimize=True)

                clean_bytes = output_buffer.getvalue()
                return clean_bytes, width, height
        except HTTPException:
            raise
        except Image.DecompressionBombError as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=TOO_LARGE) from e
        except Exception as e:
            logger.info("Image upload refused: %s", e)  # the technical reason stays in the log
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This file is damaged or isn't a real image.",
            ) from e

    async def _read_file_capped(self, file: UploadFile) -> bytes:
        """
        Reads an uploaded file in chunks up to MAX_FILE_SIZE to avoid memory exhaustion DoS.
        """
        chunk_size = 1024 * 1024  # 1 MB chunks
        total_read = 0
        chunks: list[bytes] = []

        while chunk := await file.read(chunk_size):
            total_read += len(chunk)
            if total_read > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"File size exceeds maximum allowed limit of {MAX_FILE_SIZE // (1024 * 1024)}MB.",
                )
            chunks.append(chunk)

        if not chunks:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is empty.",
            )

        return b"".join(chunks)

    async def create_media(
        self,
        db: AsyncSession,
        file: UploadFile,
        alt_text: str | None = None,
        uploaded_by: uuid.UUID | None = None,
    ) -> Media:
        """
        Validates, processes, uploads, and records a new media asset.
        Enforces:
          - File size cap (10MB) via safe chunked streaming
          - MIME type whitelist (JPEG, PNG, WebP, PDF)
          - Binary magic bytes verification against spoofing
          - Mandatory alt_text for image assets (accessibility requirement)
          - EXIF stripping and resolution capping for images
          - Strict file extension assignment based on validated format
        """
        if alt_text and len(alt_text) > MAX_ALT_TEXT:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"The description is too long. Please use {MAX_ALT_TEXT} characters or fewer.",
            )
        raw_content = await self._read_file_capped(file)
        mime_type = (file.content_type or "application/octet-stream").lower()

        # Validate MIME type and determine asset kind
        if mime_type in ALLOWED_IMAGE_TYPES:
            kind = "image"
            if not alt_text or not alt_text.strip():
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="alt_text is required for image uploads.",
                )
            if not validate_file_magic_bytes(raw_content, mime_type):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"File content does not match declared image type '{mime_type}'.",
                )
            processed_content, width, height = self.process_image(raw_content, mime_type)
            final_size = len(processed_content)
            safe_ext = ALLOWED_IMAGE_TYPES[mime_type]
        elif mime_type in ALLOWED_DOCUMENT_TYPES:
            kind = "document"
            if not validate_file_magic_bytes(raw_content, mime_type):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="File content does not match a valid PDF document header.",
                )
            processed_content = raw_content
            final_size = len(raw_content)
            width, height = None, None
            safe_ext = ALLOWED_DOCUMENT_TYPES[mime_type]
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file type '{mime_type}'. Allowed types: JPEG, PNG, WebP, PDF.",
            )

        # Sanitize original filename (strip directory traversal and cap length for DB)
        client_name = Path(file.filename or f"upload{safe_ext}").name
        safe_original_filename = client_name[:250] if client_name else f"upload{safe_ext}"

        # Generate unique storage key with validated extension (never trust client extension)
        media_id = uuid.uuid4()
        storage_key = f"uploads/{media_id}{safe_ext}"

        # Upload to S3 / MinIO / R2
        await self.upload_file_to_s3(processed_content, storage_key, mime_type)

        # Construct public URL
        public_url = f"{settings.R2_PUBLIC_URL.rstrip('/')}/{storage_key}"

        # Save to database
        media = Media(
            id=media_id,
            filename=safe_original_filename,
            url=public_url,
            key=storage_key,
            kind=kind,
            alt_text=alt_text.strip() if alt_text else None,
            mime_type=mime_type,
            size=final_size,
            width=width,
            height=height,
            uploaded_by=uploaded_by,
            created_at=datetime.now(UTC),
        )

        db.add(media)
        try:
            await db.commit()
        except Exception as exc:
            # The record wasn't saved, so don't leave its file in storage
            await db.rollback()
            await self.delete_file_from_s3(storage_key)
            if isinstance(exc, DBAPIError) and has_null_character(exc):
                raise  # bad input: the API's error handler answers 422
            logger.exception("Saving media record %s failed", media_id)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="The file was not saved. Please try again.",
            ) from exc
        await db.refresh(media)
        return media

    async def list_media(
        self,
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
        kind: str | None = None,
        q: str | None = None,
    ) -> tuple[Sequence[Media], int]:
        """Lists media assets with pagination, optional kind filter, and search."""
        offset = (page - 1) * page_size

        count_query = select(func.count(Media.id))
        items_query = (
            select(Media).order_by(Media.created_at.desc()).offset(offset).limit(page_size)
        )

        if kind:
            count_query = count_query.where(Media.kind == kind)
            items_query = items_query.where(Media.kind == kind)

        if q and q.strip():
            search_term = like_pattern(q.lower())
            search_cond = func.lower(Media.filename).like(search_term, escape="\\") | func.lower(
                Media.alt_text
            ).like(search_term, escape="\\")
            count_query = count_query.where(search_cond)
            items_query = items_query.where(search_cond)

        total_res = await db.execute(count_query)
        total = total_res.scalar_one()

        items_res = await db.execute(items_query)
        items = items_res.scalars().all()

        if items:
            counts = await self._count_uses_batch(db, [item.id for item in items])
            for item in items:
                item.reference_count = counts.get(item.id, 0)

        return items, total

    async def _count_uses_batch(
        self, db: AsyncSession, media_ids: Sequence[uuid.UUID]
    ) -> dict[uuid.UUID, int]:
        """Counts references for a page of media assets in a fixed number of queries."""
        counts: dict[uuid.UUID, int] = {mid: 0 for mid in media_ids}
        id_strs = {mid: str(mid) for mid in media_ids}

        for model, _ in CONTENT:
            rows = (
                await db.scalars(
                    select(cast(func.to_jsonb(model.__table__.table_valued()), Text)).where(
                        model.deleted_at.is_(None)
                    )
                )
            ).all()
            for row_json in rows:
                if not row_json:
                    continue
                for mid, mid_str in id_strs.items():
                    if mid_str in row_json:
                        counts[mid] += 1

        live_page = Page.deleted_at.is_(None)
        gallery_counts = await db.execute(
            select(MediaAttachment.media_id, func.count())
            .join(Page, Page.id == MediaAttachment.entity_id)
            .where(
                MediaAttachment.entity_type == "page",
                MediaAttachment.media_id.in_(media_ids),
                live_page,
            )
            .group_by(MediaAttachment.media_id)
        )
        for mid, cnt in gallery_counts:
            counts[mid] = counts.get(mid, 0) + cnt

        other_counts = await db.execute(
            select(MediaAttachment.media_id, func.count())
            .where(
                MediaAttachment.entity_type != "page",
                MediaAttachment.media_id.in_(media_ids),
            )
            .group_by(MediaAttachment.media_id)
        )
        for mid, cnt in other_counts:
            counts[mid] = counts.get(mid, 0) + cnt

        version_rows = (
            await db.scalars(
                select(cast(func.to_jsonb(PageVersion.__table__.table_valued()), Text))
                .join(Page, Page.id == PageVersion.page_id)
                .where(live_page)
            )
        ).all()
        for row_json in version_rows:
            if not row_json:
                continue
            for mid, mid_str in id_strs.items():
                if mid_str in row_json:
                    counts[mid] += 1

        settings_rows = (
            await db.scalars(
                select(cast(func.to_jsonb(SiteSettings.__table__.table_valued()), Text))
            )
        ).all()
        for row_json in settings_rows:
            if not row_json:
                continue
            for mid, mid_str in id_strs.items():
                if mid_str in row_json:
                    counts[mid] += 1

        return counts

    async def find_uses(self, db: AsyncSession, media_id: uuid.UUID) -> list[str]:
        """Every place a library file is used, e.g. "Blog post 'IVF basics'". Deleted content
        doesn't count, so a file used only by deleted items can be deleted."""
        uses: list[str] = []
        for model, label in CONTENT:
            stmt = select(model.title).where(model.deleted_at.is_(None), _mentions(model, media_id))
            uses += [f"{label} '{title}'" for title in await db.scalars(stmt.order_by(model.title))]

        live_page = Page.deleted_at.is_(None)
        galleries = select(Page.title).join(MediaAttachment, MediaAttachment.entity_id == Page.id)
        galleries = galleries.where(
            MediaAttachment.entity_type == "page", MediaAttachment.media_id == media_id, live_page
        )
        uses += [f"Gallery on '{title}'" for title in await db.scalars(galleries)]
        others = select(func.count()).where(
            MediaAttachment.media_id == media_id, MediaAttachment.entity_type != "page"
        )
        uses += ["Other attachment"] * await db.scalar(others)

        versions = select(Page.title, PageVersion.version).join(
            Page, Page.id == PageVersion.page_id
        )
        versions = versions.where(live_page, _mentions(PageVersion, media_id))
        uses += [f"Page '{t}' version {v}" for t, v in await db.execute(versions)]

        settings_row = select(func.count()).select_from(SiteSettings)
        if await db.scalar(settings_row.where(_mentions(SiteSettings, media_id))):
            uses.append("Site settings")
        return uses

    async def _get_or_404(self, db: AsyncSession, media_id: uuid.UUID) -> Media:
        media = await db.get(Media, media_id)
        if not media:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Media asset not found.",
            )
        return media

    async def get_media_by_id(self, db: AsyncSession, media_id: uuid.UUID) -> Media:
        """Retrieves a single media record by ID or raises 404."""
        media = await self._get_or_404(db, media_id)
        media.reference_count = len(await self.find_uses(db, media.id))
        return media

    async def delete_media(self, db: AsyncSession, media_id: uuid.UUID) -> None:
        """
        Deletes a library file. Refused (409, naming where) while any live content uses it.
        The database row is deleted and committed first; the stored file only after that.
        """
        media = await self._get_or_404(db, media_id)
        if uses := await self.find_uses(db, media_id):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=_in_use_message(uses))

        # Links left on deleted content (and galleries of deleted pages) would block the delete
        for column in IMAGE_LINKS:
            model = column.class_
            stmt = update(model).where(column == media_id, model.deleted_at.is_not(None))
            await db.execute(stmt.values({column.key: None}))
        deleted_pages = select(Page.id).where(Page.deleted_at.is_not(None))
        await db.execute(
            delete(MediaAttachment).where(
                MediaAttachment.media_id == media_id, MediaAttachment.entity_id.in_(deleted_pages)
            )
        )

        try:
            await db.delete(media)
            await db.commit()
        except IntegrityError as exc:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete media: it is currently referenced by other content in the database.",
            ) from exc

        # 4. Delete from S3/MinIO/R2 only after database record is successfully deleted
        await self.delete_file_from_s3(media.key)

    async def create_attachment(
        self,
        db: AsyncSession,
        attachment_in: MediaAttachmentCreate,
    ) -> MediaAttachment:
        """Attaches an existing media asset to a page or entity (e.g. facility gallery)."""
        await self._get_or_404(db, attachment_in.media_id)

        attachment = MediaAttachment(
            media_id=attachment_in.media_id,
            entity_type=attachment_in.entity_type,
            entity_id=attachment_in.entity_id,
            category=attachment_in.category,
            caption=attachment_in.caption,
            order=attachment_in.order,
        )
        db.add(attachment)
        await db.commit()

        stmt = (
            select(MediaAttachment)
            .options(selectinload(MediaAttachment.media))
            .where(MediaAttachment.id == attachment.id)
        )
        result = await db.execute(stmt)
        return result.scalar_one()

    async def delete_attachment(
        self,
        db: AsyncSession,
        attachment_id: uuid.UUID,
    ) -> None:
        """
        Detaches an asset from an entity by deleting the MediaAttachment link row.
        Does NOT delete the global Media asset or S3 file.
        """
        stmt = select(MediaAttachment).where(MediaAttachment.id == attachment_id)
        result = await db.execute(stmt)
        attachment = result.scalar_one_or_none()
        if not attachment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Media attachment not found.",
            )
        await db.delete(attachment)
        await db.commit()

    async def list_attachments(
        self,
        db: AsyncSession,
        entity_type: str,
        entity_id: uuid.UUID,
        category: str | None = None,
    ) -> Sequence[MediaAttachment]:
        """Lists all media attachments for a given entity, ordered by 'order'."""
        stmt = (
            select(MediaAttachment)
            .options(selectinload(MediaAttachment.media))
            .where(
                MediaAttachment.entity_type == entity_type,
                MediaAttachment.entity_id == entity_id,
            )
            .order_by(MediaAttachment.order.asc())
        )
        if category:
            stmt = stmt.where(MediaAttachment.category == category)
        result = await db.execute(stmt)
        return result.scalars().all()


media_service = MediaService()
