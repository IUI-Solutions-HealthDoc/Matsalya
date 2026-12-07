import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import DBAPIError
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.api.v1.router import api_v1_router
from app.core.config import settings
from app.core.csrf import OriginCheckMiddleware
from app.core.database import AsyncSessionLocal
from app.core.errors import database_error
from app.core.request_size import RequestSizeLimitMiddleware
from app.services.media import media_service
from app.services.notifications import notification_service

logger = logging.getLogger(__name__)
RETRY_INTERVAL_SECONDS = 300  # 5 minutes


async def _notification_retry_loop() -> None:
    """Periodically retries failed/pending clinic enquiry notifications."""
    while True:
        await asyncio.sleep(RETRY_INTERVAL_SECONDS)
        try:
            async with AsyncSessionLocal() as db:
                await notification_service.retry_pending_notifications(db)
        except Exception:
            logger.exception("Notification retry background loop error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup tasks: ensure storage bucket exists in development
    await media_service.ensure_bucket_exists()
    retry_task = (
        asyncio.create_task(_notification_retry_loop()) if settings.ENVIRONMENT != "test" else None
    )
    try:
        yield
    finally:
        if retry_task is not None:
            retry_task.cancel()
            with suppress(asyncio.CancelledError):
                await retry_task


# Gate interactive API documentation in production environments
docs_enabled = settings.ENABLE_DOCS and settings.ENVIRONMENT != "production"

app = FastAPI(
    title="Matsalya IVF Hospital API",
    version="1.0.0",
    description="Backend API for Matsalya IVF Hospital public site and admin panel.",
    docs_url="/docs" if docs_enabled else None,
    redoc_url="/redoc" if docs_enabled else None,
    openapi_url="/openapi.json" if docs_enabled else None,
    lifespan=lifespan,
)
app.add_exception_handler(DBAPIError, database_error)


# Defensive Security Headers Middleware
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if settings.ENVIRONMENT == "production":
            # One week, this host only: easy to lengthen once HTTPS is settled everywhere
            response.headers["Strict-Transport-Security"] = "max-age=604800"
        return response


# Added first, so it runs last of these: a refusal still gets the security and CORS headers
app.add_middleware(RequestSizeLimitMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
# Data-changing requests must come from our own website (CSRF); added before CORS, so CORS runs
# first: pre-flights are answered there, and a refusal still carries the CORS headers.
app.add_middleware(OriginCheckMiddleware)

# CORS Middleware for Next.js web application
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API v1
app.include_router(api_v1_router, prefix="/api/v1")


@app.get("/", tags=["Root"])
async def root():
    return {
        "message": "Welcome to Matsalya IVF Hospital API",
        "docs": "/docs",
        "health": "/api/v1/health",
    }
