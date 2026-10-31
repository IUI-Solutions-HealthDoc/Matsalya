from typing import List, Union
from pydantic import AnyHttpUrl, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/matsalya"

    # Authentication & JWT
    JWT_SECRET: str = "change-this-secret-in-production-min-32-chars-long"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_HOURS: int = 8
    IDLE_SESSION_TIMEOUT_MINUTES: int = 30

    # Cookie settings
    COOKIE_DOMAIN: str = ""
    COOKIE_SECURE: bool = False

    # CORS & Frontend URLs
    ALLOWED_ORIGINS: Union[List[str], str] = "http://localhost:3000"
    FRONTEND_URL: str = "http://localhost:3000"

    # Next.js ISR & Preview secrets
    REVALIDATE_SECRET: str = "local-revalidate-secret"
    PREVIEW_SECRET: str = "local-preview-secret"

    # Cloudflare Turnstile
    TURNSTILE_SECRET: str = "1x0000000000000000000000000000000AA"

    # Email notifications
    EMAIL_PROVIDER_KEY: str = "mock-email-key"
    EMAIL_FROM_ADDRESS: str = "care@matsalya.com"
    NOTIFY_EMAIL_TO: str = "hospital-inbox@matsalya.com"

    # Data Retention
    ENQUIRY_RETENTION_DAYS: int = 365

    # Cloudflare R2 Media Storage
    R2_ACCOUNT_ID: str = ""
    R2_ACCESS_KEY_ID: str = ""
    R2_SECRET_ACCESS_KEY: str = ""
    R2_BUCKET_NAME: str = "matsalya-media-dev"
    R2_PUBLIC_URL: str = "https://media.matsalya.local"

    # Observability
    SENTRY_DSN: str = ""
    LOG_LEVEL: str = "INFO"

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        return []


settings = Settings()

