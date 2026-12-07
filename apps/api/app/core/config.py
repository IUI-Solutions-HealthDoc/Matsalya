import re

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_JWT_SECRET = "change-this-secret-in-production-min-32-chars-long"
EXAMPLE_JWT_SECRET = "replace_with_a_secure_random_secret_at_least_32_chars_long"
DEFAULT_REVALIDATE_SECRET = "local-revalidate-secret"
EXAMPLE_REVALIDATE_SECRET = "replace_with_shared_revalidate_secret_key_12345"
# Cloudflare's Turnstile test secrets: 1x… always passes, 2x… always fails, 3x… "already used"
TURNSTILE_TEST_SECRET = re.compile(r"[123]x0+AA")


class Settings(BaseSettings):
    # hide_input_in_errors: a refusal at start-up names the problems, never the values (secrets)
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", hide_input_in_errors=True
    )

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/matsalya"

    # Authentication & JWT
    JWT_SECRET: str = DEFAULT_JWT_SECRET
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_HOURS: int = 8
    IDLE_SESSION_TIMEOUT_MINUTES: int = 30

    # Cookie settings
    COOKIE_DOMAIN: str = ""
    COOKIE_SECURE: bool = False

    # CORS & Frontend URLs
    ALLOWED_ORIGINS: list[str] | str = "http://localhost:3000"
    FRONTEND_URL: str = "http://localhost:3000"

    # Shared with Next.js: lets the API refresh public pages after a publish
    REVALIDATE_SECRET: str = DEFAULT_REVALIDATE_SECRET

    # Environment & Docs (fail-closed: defaults to production unless explicitly set to development/test)
    ENVIRONMENT: str = "production"
    ENABLE_DOCS: bool = True

    # Cloudflare Turnstile
    TURNSTILE_SECRET: str = "1x0000000000000000000000000000000AA"
    TURNSTILE_ENABLED: bool = True

    # Reverse proxy / Rate limiting
    TRUST_PROXY_HEADERS: bool = False
    TRUSTED_PROXY_CIDRS: list[str] | str = (
        "127.0.0.1/32,::1/128,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"
    )

    # Email notifications
    EMAIL_PROVIDER_KEY: str = "mock-email-key"
    EMAIL_FROM_ADDRESS: str = "care@matsalya.com"
    AUTO_REPLY_FROM: str = "care@matsalya.com"
    NOTIFY_EMAIL_TO: str = "hospital-inbox@matsalya.com"

    # Data Retention
    ENQUIRY_RETENTION_DAYS: int = 365

    # Cloudflare R2 / S3-compatible Object Storage (Local MinIO or Cloudflare R2)
    # When running locally with Docker MinIO:
    #   S3_ENDPOINT_URL="http://localhost:9000"
    #   R2_ACCESS_KEY_ID="minioadmin"
    #   R2_SECRET_ACCESS_KEY="minioadmin"
    #   R2_BUCKET_NAME="matsalya-media"
    #   R2_PUBLIC_URL="http://localhost:9000/matsalya-media"
    # When running with Cloudflare R2 in Staging / Production:
    #   S3_ENDPOINT_URL="" (or omitted)
    #   R2_ACCOUNT_ID="<your-cloudflare-account-id>"
    #   R2_ACCESS_KEY_ID="<your-r2-access-key-id>"
    #   R2_SECRET_ACCESS_KEY="<your-r2-secret-access-key>"
    #   R2_BUCKET_NAME="matsalya-media-prod"
    #   R2_PUBLIC_URL="https://media.matsalya.com"
    S3_ENDPOINT_URL: str | None = None
    R2_ACCOUNT_ID: str = ""
    R2_ACCESS_KEY_ID: str = "minioadmin"
    R2_SECRET_ACCESS_KEY: str = "minioadmin"
    R2_BUCKET_NAME: str = "matsalya-media"
    R2_PUBLIC_URL: str = "http://localhost:9000/matsalya-media"

    @property
    def s3_endpoint(self) -> str:
        """
        Dynamically resolves the S3 endpoint URL.
        Returns S3_ENDPOINT_URL if set (e.g. MinIO in Docker),
        otherwise resolves Cloudflare R2 endpoint if R2_ACCOUNT_ID is provided,
        or defaults to local MinIO endpoint (http://localhost:9000).
        """
        if self.S3_ENDPOINT_URL and self.S3_ENDPOINT_URL.strip():
            return self.S3_ENDPOINT_URL.strip()
        if self.R2_ACCOUNT_ID and self.R2_ACCOUNT_ID.strip():
            return f"https://{self.R2_ACCOUNT_ID.strip()}.r2.cloudflarestorage.com"
        return "http://localhost:9000"

    # Observability
    SENTRY_DSN: str = ""
    LOG_LEVEL: str = "INFO"

    @field_validator("ALLOWED_ORIGINS", "TRUSTED_PROXY_CIDRS", mode="before")
    @classmethod
    def assemble_csv_list(cls, v: str | list[str]) -> list[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        return []

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        """Refuse to start in production (ENVIRONMENT=production) with an unsafe setting, naming
        every one. A staging server should run the same check once it exists."""
        if self.ENVIRONMENT != "production":
            return self
        problems = []
        jwt_secret = self.JWT_SECRET.strip()
        if (
            jwt_secret in ("", DEFAULT_JWT_SECRET, EXAMPLE_JWT_SECRET)
            or jwt_secret.lower().startswith("replace_with")
            or len(jwt_secret) < 32
        ):
            problems.append("JWT_SECRET must be a secret of at least 32 characters")
        revalidate_secret = self.REVALIDATE_SECRET.strip()
        if revalidate_secret in (
            "",
            DEFAULT_REVALIDATE_SECRET,
            EXAMPLE_REVALIDATE_SECRET,
        ) or revalidate_secret.lower().startswith("replace_with"):
            problems.append("REVALIDATE_SECRET must be set to a secret")
        if not self.COOKIE_SECURE:
            problems.append("COOKIE_SECURE must be true, so login cookies only travel over HTTPS")
        if self.TURNSTILE_ENABLED and (
            not self.TURNSTILE_SECRET.strip()
            or TURNSTILE_TEST_SECRET.fullmatch(self.TURNSTILE_SECRET)
        ):
            problems.append("TURNSTILE_SECRET must be the real Cloudflare secret, not a test key")
        if problems:
            raise ValueError("Unsafe production settings: " + "; ".join(problems))
        return self


settings = Settings()
