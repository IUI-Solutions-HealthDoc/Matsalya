import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import DataEnvelope, PaginatedDataEnvelope, PaginationMeta
from app.schemas.media import MediaAttachmentCreate, MediaAttachmentRead, MediaRead
from app.services.media import media_service

# Every media route needs the media permission: public pages get image URLs inside their own responses
can_manage_media = require_permission(permissions.MEDIA)
router = APIRouter(dependencies=[Depends(can_manage_media)])


@router.post(
    "/upload",
    response_model=DataEnvelope[MediaRead],
    status_code=status.HTTP_201_CREATED,
    summary="Upload media file (Admin)",
    description="Upload an image (JPEG, PNG, WebP) or document (PDF). Images have EXIF stripped and alt_text is required.",
)
async def upload_media(
    file: Annotated[UploadFile, File(description="The media file to upload")],
    db: Annotated[AsyncSession, Depends(get_db)],
    admin: Annotated[User, Depends(can_manage_media)],
    alt_text: Annotated[
        str | None,
        Form(description="Required description for image accessibility (500 characters at most)"),
    ] = None,
):
    media = await media_service.create_media(
        db=db,
        file=file,
        alt_text=alt_text,
        uploaded_by=admin.id,
    )
    return DataEnvelope(data=media)


@router.get(
    "",
    response_model=PaginatedDataEnvelope[MediaRead],
    summary="List media library assets (Admin)",
    description="Retrieve paginated list of media files, optionally filtered by kind ('image' or 'document') or searched by query string.",
)
async def list_media(
    db: Annotated[AsyncSession, Depends(get_db)],
    page: Annotated[int, Query(ge=1, description="Page number")] = 1,
    page_size: Annotated[int, Query(ge=1, le=100, description="Items per page")] = 20,
    kind: Annotated[str | None, Query(description="Filter by kind: 'image' or 'document'")] = None,
    q: Annotated[str | None, Query(description="Search term matching filename or alt_text")] = None,
):
    items, total = await media_service.list_media(
        db=db,
        page=page,
        page_size=page_size,
        kind=kind,
        q=q,
    )
    return PaginatedDataEnvelope(
        data=items,
        meta=PaginationMeta(page=page, page_size=page_size, total=total),
    )


# /attachments routes must stay above /{media_id}, or "attachments" is parsed as a media_id
@router.post(
    "/attachments",
    response_model=DataEnvelope[MediaAttachmentRead],
    status_code=status.HTTP_201_CREATED,
    summary="Attach media asset to entity (Admin)",
    description="Creates a polymorphic link attaching a media asset to a page, treatment, or facility gallery.",
)
async def create_attachment(
    attachment_in: MediaAttachmentCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    attachment = await media_service.create_attachment(db=db, attachment_in=attachment_in)
    return DataEnvelope(data=attachment)


@router.get(
    "/attachments",
    response_model=DataEnvelope[list[MediaAttachmentRead]],
    summary="List entity media attachments",
    description="Retrieve all media assets attached to a specific entity, ordered by display order.",
)
async def list_attachments(
    entity_type: Annotated[str, Query(description="Entity type: treatment, page, facility, etc.")],
    entity_id: Annotated[uuid.UUID, Query(description="Target entity UUID")],
    db: Annotated[AsyncSession, Depends(get_db)],
    category: Annotated[
        str | None, Query(description="Optional category filter (e.g. 'gallery')")
    ] = None,
):
    attachments = await media_service.list_attachments(
        db=db, entity_type=entity_type, entity_id=entity_id, category=category
    )
    return DataEnvelope(data=list(attachments))


@router.delete(
    "/attachments/{attachment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Detach media asset from entity (Admin)",
    description="Removes attachment link row. Does NOT delete the global media asset or S3 file.",
)
async def delete_attachment(
    attachment_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await media_service.delete_attachment(db=db, attachment_id=attachment_id)


@router.get(
    "/{media_id}",
    response_model=DataEnvelope[MediaRead],
    summary="Get media asset details",
)
async def get_media(
    media_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    media = await media_service.get_media_by_id(db=db, media_id=media_id)
    return DataEnvelope(data=media)


@router.delete(
    "/{media_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete media asset (Admin)",
    description="Deletes media from S3/MinIO and database. Returns HTTP 409 if asset is referenced by content.",
)
async def delete_media(
    media_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    await media_service.delete_media(db=db, media_id=media_id)
