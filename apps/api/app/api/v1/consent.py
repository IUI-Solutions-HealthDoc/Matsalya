from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.common import DataEnvelope
from app.schemas.page_version import ConsentVersionRead
from app.services.consent import get_current_policy_version

router = APIRouter()


@router.get(
    "",
    response_model=DataEnvelope[ConsentVersionRead],
    summary="Current privacy policy version (Public)",
    description="The version the Book Your Consultation form must send as consent_policy_version.",
)
async def get_consent_version(db: Annotated[AsyncSession, Depends(get_db)]):
    version = await get_current_policy_version(db)
    if version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No published privacy policy version found",
        )
    return {"data": ConsentVersionRead(version=version)}
