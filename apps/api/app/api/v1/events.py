import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import enforce_rate_limit, get_client_ip
from app.models.base import utc_now
from app.models.conversion_event import ConversionEvent
from app.schemas.common import DataEnvelope
from app.schemas.conversion_event import ConversionEventCreate, ConversionEventRead

router = APIRouter()


@router.post(
    "/call-click",
    response_model=DataEnvelope[ConversionEventRead],
    status_code=status.HTTP_201_CREATED,
    summary="Record call button click attribution",
    description="Logs conversion events when visitors click to telephone the hospital.",
)
async def record_call_click(
    event_in: ConversionEventCreate,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    client_ip = get_client_ip(request)
    await enforce_rate_limit(
        db=db,
        key=f"call-click:{client_ip}",
        limit=20,
        window_seconds=300,
    )

    event = ConversionEvent(
        id=uuid.uuid4(),
        channel=event_in.channel or "phone_call",
        source_page=event_in.source_page,
        treatment_slug=event_in.treatment_slug,
        created_at=utc_now(),
    )
    db.add(event)
    await db.commit()
    await db.refresh(event)

    return DataEnvelope(data=event)
