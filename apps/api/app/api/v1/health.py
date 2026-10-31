from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health_check():
    """Health check endpoint for Railway and uptime monitors."""
    return {"status": "ok", "service": "matsalya-api"}

