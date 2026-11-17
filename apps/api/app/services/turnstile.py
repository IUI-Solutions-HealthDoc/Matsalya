import logging

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

CLOUDFLARE_TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"

# Official Cloudflare test secret keys
CLOUDFLARE_ALWAYS_PASSES_SECRET = "1x0000000000000000000000000000000AA"
CLOUDFLARE_ALWAYS_FAILS_SECRET = "2x0000000000000000000000000000000AA"


async def verify_turnstile_token(token: str | None, client_ip: str | None = None) -> bool:
    """
    Verifies Cloudflare Turnstile token server-side.

    Behavior:
    - If TURNSTILE_ENABLED is False: always returns True.
    - In development/test mode:
      - Allows omitting the token so local UI & automated tests without CAPTCHA pass cleanly.
      - Recognizes official Cloudflare test dummy keys deterministically without network calls.
    - In production mode:
      - Strictly requires a non-empty token.
      - Verifies the token against Cloudflare's verification API.
    """
    if not settings.TURNSTILE_ENABLED:
        return True

    # Development & test environment handling (zero friction for local work)
    if settings.ENVIRONMENT in ("development", "test"):
        if not token or not token.strip():
            # In dev/test, allow submissions without a token so local frontend functions smoothly
            return True

        token_str = token.strip()
        if token_str in ("mock-turnstile-token", "valid-turnstile-token"):
            return True
        if token_str in ("invalid-turnstile-token", "invalid-token"):
            return False

        # If using Cloudflare's dummy test secret keys, evaluate deterministically offline
        if settings.TURNSTILE_SECRET == CLOUDFLARE_ALWAYS_PASSES_SECRET:
            return True
        if settings.TURNSTILE_SECRET == CLOUDFLARE_ALWAYS_FAILS_SECRET:
            return False

    # Production verification (or dev when an explicit real token is tested)
    if not token or not token.strip():
        logger.warning(
            "Turnstile verification rejected: missing token in %s environment", settings.ENVIRONMENT
        )
        return False

    payload = {
        "secret": settings.TURNSTILE_SECRET,
        "response": token.strip(),
    }
    if client_ip:
        payload["remoteip"] = client_ip

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(CLOUDFLARE_TURNSTILE_VERIFY_URL, data=payload)
            if resp.status_code != 200:
                logger.error("Turnstile API returned status code %s", resp.status_code)
                return False

            result = resp.json()
            success = bool(result.get("success", False))
            if not success:
                logger.warning(
                    "Turnstile verification failed: error-codes=%s",
                    result.get("error-codes", []),
                )
            return success
    except (httpx.HTTPError, OSError) as exc:
        logger.error("Turnstile verification request failed: %s", exc)
        return False
