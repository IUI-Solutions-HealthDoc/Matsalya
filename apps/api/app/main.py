from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router
from app.core.config import settings
from app.services.media import media_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup tasks: ensure storage bucket exists in development
    await media_service.ensure_bucket_exists()
    yield
    # Shutdown tasks (e.g. close connection pools)


app = FastAPI(
    title="Matsalya IVF Hospital API",
    version="1.0.0",
    description="Backend API for Matsalya IVF Hospital public site and admin panel.",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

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
