"""In production (ENVIRONMENT=production) the API refuses to start with an unsafe setting."""

import pytest
from pydantic import ValidationError

from app.core.config import Settings

SAFE_PRODUCTION = {
    "ENVIRONMENT": "production",
    "JWT_SECRET": "a-real-secret-of-at-least-thirty-two-chars",
    "REVALIDATE_SECRET": "a-real-revalidate-secret",
    "COOKIE_SECURE": True,
    "TURNSTILE_SECRET": "0x4AAAAAAAreal-looking-secret",
}


def production(**changes) -> Settings:
    return Settings(_env_file=None, **(SAFE_PRODUCTION | changes))


def test_a_safe_production_setup_starts():
    assert production().ENVIRONMENT == "production"


@pytest.mark.parametrize(
    ("change", "named"),
    [
        ({"JWT_SECRET": "change-this-secret-in-production-min-32-chars-long"}, "JWT_SECRET"),
        (
            {"JWT_SECRET": "replace_with_a_secure_random_secret_at_least_32_chars_long"},
            "JWT_SECRET",
        ),
        ({"JWT_SECRET": "replace_with_any_other_placeholder_string"}, "JWT_SECRET"),
        ({"JWT_SECRET": ""}, "JWT_SECRET"),
        ({"JWT_SECRET": "too-short"}, "JWT_SECRET"),
        ({"REVALIDATE_SECRET": "local-revalidate-secret"}, "REVALIDATE_SECRET"),
        (
            {"REVALIDATE_SECRET": "replace_with_shared_revalidate_secret_key_12345"},
            "REVALIDATE_SECRET",
        ),
        ({"REVALIDATE_SECRET": "replace_with_anything"}, "REVALIDATE_SECRET"),
        ({"REVALIDATE_SECRET": ""}, "REVALIDATE_SECRET"),
        ({"REVALIDATE_SECRET": "   "}, "REVALIDATE_SECRET"),
        ({"COOKIE_SECURE": False}, "COOKIE_SECURE"),
        ({"TURNSTILE_SECRET": "1x0000000000000000000000000000000AA"}, "TURNSTILE_SECRET"),
        ({"TURNSTILE_SECRET": "2x0000000000000000000000000000000AA"}, "TURNSTILE_SECRET"),
        ({"TURNSTILE_SECRET": "3x0000000000000000000000000000000AA"}, "TURNSTILE_SECRET"),
        ({"TURNSTILE_SECRET": ""}, "TURNSTILE_SECRET"),
    ],
)
def test_production_refuses_an_unsafe_setting(change, named):
    with pytest.raises(ValidationError, match=named):
        production(**change)


def test_environment_defaults_to_production_and_fails_closed(monkeypatch):
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    with pytest.raises(ValidationError, match="Unsafe production settings"):
        Settings(_env_file=None)


def test_a_refusal_never_shows_the_settings_values():
    """The error goes to the server's logs: it names each problem, but no secret or address."""
    secrets = {
        "JWT_SECRET": "short-but-secret-XYZ123",
        "REVALIDATE_SECRET": "local-revalidate-secret",
        "DATABASE_URL": "postgresql+asyncpg://staff:db-password-QWE987@db.internal:5432/matsalya",
        "R2_SECRET_ACCESS_KEY": "r2-secret-ASD456",
    }
    with pytest.raises(ValidationError) as refused:
        production(**secrets)
    message = str(refused.value)
    assert "JWT_SECRET must be" in message
    for value in ("XYZ123", "QWE987", "db.internal", "ASD456", "input_value"):
        assert value not in message


def test_every_unsafe_setting_is_named_at_once():
    with pytest.raises(ValidationError) as refused:
        Settings(_env_file=None, ENVIRONMENT="production")  # all defaults
    for name in ("JWT_SECRET", "REVALIDATE_SECRET", "COOKIE_SECURE", "TURNSTILE_SECRET"):
        assert name in str(refused.value)


def test_development_keeps_its_easy_defaults():
    assert Settings(_env_file=None, ENVIRONMENT="development").COOKIE_SECURE is False
