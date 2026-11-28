import ipaddress
from datetime import timedelta

from fastapi import HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.base import utc_now
from app.models.rate_limit_bucket import RateLimitBucket


async def enforce_rate_limit(
    db: AsyncSession,
    key: str,
    limit: int = 5,
    window_seconds: int = 600,
) -> None:
    """
    Enforces a database-backed rate limit using the rate_limit_buckets table.
    Shared across multiple server instances.
    """
    now = utc_now()
    result = await db.execute(select(RateLimitBucket).where(RateLimitBucket.key == key))
    bucket = result.scalar_one_or_none()

    if not isinstance(bucket, RateLimitBucket):
        bucket = RateLimitBucket(key=key, count=1, window_start=now)
        db.add(bucket)
        await db.commit()
        return

    # Check if window has expired
    if now - bucket.window_start > timedelta(seconds=window_seconds):
        bucket.count = 1
        bucket.window_start = now
        await db.commit()
        return

    if bucket.count >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait a few minutes before submitting again.",
        )

    bucket.count += 1
    await db.commit()


def _is_trusted_proxy(ip_str: str) -> bool:
    try:
        addr = ipaddress.ip_address(ip_str.strip())
    except ValueError:
        return False
    cidrs = settings.TRUSTED_PROXY_CIDRS
    if isinstance(cidrs, str):
        cidrs = [c.strip() for c in cidrs.split(",") if c.strip()]
    for cidr in cidrs:
        try:
            if addr in ipaddress.ip_network(cidr, strict=False):
                return True
        except ValueError:
            continue
    return False


def get_client_ip(request: Request) -> str:
    """
    Extracts the client IP address.
    When TRUST_PROXY_HEADERS is enabled and the direct TCP peer is a trusted proxy,
    reads CF-Connecting-IP or the rightmost untrusted hop in X-Forwarded-For;
    otherwise relies exclusively on the direct connection socket.
    """
    peer_ip = request.client.host if request.client and request.client.host else None

    if settings.TRUST_PROXY_HEADERS and peer_ip and _is_trusted_proxy(peer_ip):
        cf_ip = request.headers.get("CF-Connecting-IP")
        if cf_ip and cf_ip.strip():
            return cf_ip.strip()

        x_forwarded = request.headers.get("X-Forwarded-For")
        if x_forwarded and x_forwarded.strip():
            hops = [h.strip() for h in x_forwarded.split(",") if h.strip()]
            for hop in reversed(hops):
                if not _is_trusted_proxy(hop):
                    return hop
            if hops:
                return hops[0]

    return peer_ip or "127.0.0.1"
