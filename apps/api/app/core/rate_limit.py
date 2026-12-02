import ipaddress
from datetime import timedelta

from fastapi import HTTPException, Request, status
from sqlalchemy import case
from sqlalchemy.dialects.postgresql import insert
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

    One statement creates the counter or adds one to it (starting again when the window has
    passed) and returns the new count, so requests arriving at the same moment can neither
    clash on creating it (a 500) nor be counted as one.
    """
    now = utc_now()
    bucket = RateLimitBucket.__table__.c
    window_over = bucket.window_start < now - timedelta(seconds=window_seconds)
    stmt = (
        insert(RateLimitBucket)
        .values(key=key, count=1, window_start=now)
        .on_conflict_do_update(
            index_elements=[bucket.key],
            set_={
                "count": case((window_over, 1), else_=bucket.count + 1),
                "window_start": case((window_over, now), else_=bucket.window_start),
            },
        )
        .returning(bucket.count)
    )
    count = (await db.execute(stmt)).scalar_one()
    await db.commit()

    if count > limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait a few minutes before submitting again.",
        )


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
