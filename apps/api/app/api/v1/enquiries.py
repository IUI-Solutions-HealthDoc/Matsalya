import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy import desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions
from app.core.auth import require_permission
from app.core.database import get_db, like_pattern
from app.core.rate_limit import enforce_rate_limit, get_client_ip
from app.models.base import utc_now
from app.models.enquiry import Enquiry
from app.models.treatment import Treatment
from app.schemas.common import (
    DataEnvelope,
    ErrorDetail,
    ErrorEnvelope,
    PaginatedDataEnvelope,
    PaginationMeta,
)
from app.schemas.enquiry import EnquiryCreate, EnquiryRead, EnquiryUpdate
from app.services.consent import get_current_policy_version
from app.services.notifications import notification_service
from app.services.turnstile import verify_turnstile_token

router = APIRouter()

ADMIN = [Depends(require_permission(permissions.ENQUIRIES))]


@router.post(
    "",
    response_model=DataEnvelope[EnquiryRead],
    status_code=status.HTTP_201_CREATED,
    summary="Submit consultation request (Public)",
    description="Submit a consultation request from the public website. Triggers confirmation email and clinic alert.",
    responses={
        409: {"model": ErrorEnvelope, "description": "consent_outdated: policy version changed"},
        422: {"model": ErrorEnvelope, "description": "treatment_unavailable: deleted or unknown"},
        503: {"model": ErrorEnvelope, "description": "consent_unavailable: no published policy"},
    },
)
async def create_enquiry(
    enquiry_in: EnquiryCreate,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    background_tasks: BackgroundTasks,
):
    # 1. Rate limiting by IP (5 submissions per 10 minutes)
    client_ip = get_client_ip(request)
    await enforce_rate_limit(
        db=db,
        key=f"enquiry:{client_ip}",
        limit=5,
        window_seconds=600,
    )

    # 2. Consent must be for the live privacy policy version (ARCHITECTURE.md §9.1)
    current_version = await get_current_policy_version(db)
    if current_version is None:
        return _error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "consent_unavailable",
            "Online booking is unavailable right now. Please call the clinic.",
        )
    if enquiry_in.consent_policy_version != current_version:
        return _error(
            status.HTTP_409_CONFLICT,
            "consent_outdated",
            "Our privacy policy has been updated. Please review it and submit again.",
        )

    # 3. Check spam honeypot
    is_spam = bool(enquiry_in.honeypot and enquiry_in.honeypot.strip())
    initial_status = "spam" if is_spam else "new"

    # 4. Anti-bot verification (Cloudflare Turnstile)
    is_human = await verify_turnstile_token(enquiry_in.turnstile_token, client_ip)
    if not is_human:
        return _error(
            status.HTTP_400_BAD_REQUEST,
            "turnstile_failed",
            "Security challenge verification failed. Please refresh the page and try again.",
        )

    # 5. A treatment page's form sends its treatment, which may have been deleted since
    if enquiry_in.treatment_id and not await db.scalar(
        select(Treatment.id).where(
            Treatment.id == enquiry_in.treatment_id, Treatment.deleted_at.is_(None)
        )
    ):
        return _error(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "treatment_unavailable",
            "This treatment is no longer offered. Please refresh the page and try again.",
        )

    # 6. Create database record
    enquiry_data = enquiry_in.model_dump(exclude={"honeypot", "turnstile_token"})
    now = utc_now()
    enquiry = Enquiry(
        id=uuid.uuid4(),
        **enquiry_data,
        status=initial_status,
        source="website",
        notification_status="pending",
        notification_attempts=0,
        created_at=now,
        updated_at=now,
    )
    db.add(enquiry)
    await db.commit()
    await db.refresh(enquiry)

    # 5. Trigger notifications if not flagged as spam
    if not is_spam:
        # Background task allows immediate API response while emails dispatch safely
        background_tasks.add_task(
            _dispatch_notifications_task,
            enquiry_id=enquiry.id,
        )

    return DataEnvelope(data=enquiry)


def _error(status_code: int, code: str, message: str) -> JSONResponse:
    body = ErrorEnvelope(error=ErrorDetail(code=code, message=message))
    return JSONResponse(status_code=status_code, content=body.model_dump())


async def _dispatch_notifications_task(enquiry_id: uuid.UUID) -> None:
    """
    Background worker to send visitor confirmation and staff notification.
    """
    from app.core.database import AsyncSessionLocal

    async with AsyncSessionLocal() as session:
        result = await session.execute(select(Enquiry).where(Enquiry.id == enquiry_id))
        enquiry = result.scalar_one_or_none()
        if enquiry and enquiry.status != "spam":
            await notification_service.process_enquiry_notifications(enquiry)
            await session.commit()


@router.get(
    "",
    response_model=PaginatedDataEnvelope[EnquiryRead],
    dependencies=ADMIN,
    summary="List enquiries (Admin)",
    description="Retrieve paginated enquiries filtered by status ('new', 'contacted', 'closed', 'spam') or search query.",
)
async def list_enquiries(
    db: Annotated[AsyncSession, Depends(get_db)],
    page: Annotated[int, Query(ge=1, description="Page number")] = 1,
    page_size: Annotated[int, Query(ge=1, le=100, description="Items per page")] = 20,
    status_filter: Annotated[
        str | None, Query(alias="status", description="Filter by status")
    ] = None,
    q: Annotated[str | None, Query(description="Search by name, phone, or email")] = None,
):
    query = select(Enquiry)

    if status_filter:
        query = query.where(Enquiry.status == status_filter.lower())

    if q and q.strip():
        search_term = like_pattern(q)
        query = query.where(
            or_(
                Enquiry.name.ilike(search_term, escape="\\"),
                Enquiry.phone.ilike(search_term, escape="\\"),
                Enquiry.email.ilike(search_term, escape="\\"),
            )
        )

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    # Paginate and order by newest first
    offset = (page - 1) * page_size
    query = query.order_by(desc(Enquiry.created_at)).offset(offset).limit(page_size)

    result = await db.execute(query)
    items = list(result.scalars().all())

    return PaginatedDataEnvelope(
        data=items,
        meta=PaginationMeta(page=page, page_size=page_size, total=total),
    )


@router.get(
    "/{enquiry_id}",
    response_model=DataEnvelope[EnquiryRead],
    dependencies=ADMIN,
    summary="Get enquiry detail (Admin)",
)
async def get_enquiry(
    enquiry_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Enquiry).where(Enquiry.id == enquiry_id))
    enquiry = result.scalar_one_or_none()
    if not enquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )
    return DataEnvelope(data=enquiry)


@router.patch(
    "/{enquiry_id}",
    response_model=DataEnvelope[EnquiryRead],
    dependencies=ADMIN,
    summary="Update enquiry status / notes (Admin)",
)
async def update_enquiry(
    enquiry_id: uuid.UUID,
    enquiry_update: EnquiryUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Enquiry).where(Enquiry.id == enquiry_id))
    enquiry = result.scalar_one_or_none()
    if not enquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )

    if enquiry_update.status is not None:
        enquiry.status = enquiry_update.status
    if enquiry_update.notes is not None:
        enquiry.notes = enquiry_update.notes

    await db.commit()
    await db.refresh(enquiry)
    return DataEnvelope(data=enquiry)


@router.post(
    "/{enquiry_id}/anonymize",
    response_model=DataEnvelope[EnquiryRead],
    dependencies=[Depends(require_permission(permissions.ENQUIRIES_ERASE))],
    summary="Anonymize patient data (DPDP Act compliance)",
    description="Redacts sensitive personal information (name, phone, email, message, notes) while keeping aggregate metrics.",
)
async def anonymize_enquiry(
    enquiry_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Enquiry).where(Enquiry.id == enquiry_id))
    enquiry = result.scalar_one_or_none()
    if not enquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )

    enquiry.name = "[Redacted]"
    enquiry.phone = "[Redacted]"
    enquiry.email = "redacted@matsalya.local"
    enquiry.message = None
    enquiry.notes = None
    enquiry.anonymized_at = utc_now()

    await db.commit()
    await db.refresh(enquiry)
    return DataEnvelope(data=enquiry)
