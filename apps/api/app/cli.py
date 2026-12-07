import argparse
import asyncio
import getpass
import sys
from datetime import timedelta
from typing import Any, cast

from sqlalchemy import CursorResult, and_, delete, func, or_, select, update

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.permissions import ROLE_PERMISSIONS
from app.core.security import get_password_hash
from app.models.base import utc_now
from app.models.enquiry import Enquiry
from app.models.rate_limit_bucket import RateLimitBucket
from app.models.refresh_token import RefreshToken
from app.models.user import User

# Longer than any rate-limit window (the longest is 10 minutes)
RATE_LIMIT_KEEP = timedelta(days=1)


async def create_admin(
    email: str | None = None,
    password: str | None = None,
    name: str | None = None,
    role: str = "admin",
) -> None:
    """Create a staff account; role='admin' unless another role is given."""
    if not email:
        email = input("Admin email: ").strip()
    if not email:
        print("Error: Email is required.", file=sys.stderr)
        sys.exit(1)

    if not password:
        password = getpass.getpass("Admin password (min 8 chars): ").strip()
    if not password or len(password) < 8:
        print("Error: Password must be at least 8 characters long.", file=sys.stderr)
        sys.exit(1)

    normalized_email = email.lower().strip()

    async with AsyncSessionLocal() as db:
        stmt = select(User).where(func.lower(User.email) == normalized_email)
        result = await db.execute(stmt)
        existing = result.scalar_one_or_none()

        if existing:
            print(f"Admin user with email '{normalized_email}' already exists.")
            return

        hashed = get_password_hash(password)
        new_admin = User(
            email=normalized_email,
            hashed_password=hashed,
            full_name=name.strip() if name else "Hospital Administrator",
            role=role,
            is_active=True,
        )
        db.add(new_admin)
        await db.commit()
        print(f"User '{normalized_email}' ({role}) successfully created.")


async def reset_password(email: str | None = None, new_password: str | None = None) -> None:
    """Reset password for an existing administrator and revoke all active sessions."""
    if not email:
        email = input("Admin email to reset: ").strip()
    if not email:
        print("Error: Email is required.", file=sys.stderr)
        sys.exit(1)

    if not new_password:
        new_password = getpass.getpass("New password (min 8 chars): ").strip()
    if not new_password or len(new_password) < 8:
        print("Error: Password must be at least 8 characters long.", file=sys.stderr)
        sys.exit(1)

    normalized_email = email.lower().strip()

    async with AsyncSessionLocal() as db:
        stmt = select(User).where(func.lower(User.email) == normalized_email)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()

        if not user:
            print(f"Error: User with email '{normalized_email}' not found.", file=sys.stderr)
            sys.exit(1)

        user.hashed_password = get_password_hash(new_password)
        user.token_version = getattr(user, "token_version", 1) + 1

        # Invalidate all active sessions for security
        now = utc_now()
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        await db.commit()
        print(
            f"Password for user '{normalized_email}' successfully reset, and active sessions revoked."
        )


async def retry_notifications():
    """Retry failed or pending clinic enquiry notifications."""
    from app.services.notifications import notification_service

    print("Executing: retry-notifications...")
    async with AsyncSessionLocal() as db:
        stats = await notification_service.retry_pending_notifications(db)
    print(
        f"Notification retry complete: {stats['retried']} retried, "
        f"{stats['sent']} sent, {stats['failed']} failed."
    )


async def purge_expired_enquiries():
    """Daily retention job: anonymize expired enquiries and purge stale tokens."""
    print("Executing: purge-expired-enquiries...")
    now = utc_now()
    retention_cutoff = now - timedelta(days=settings.ENQUIRY_RETENTION_DAYS)
    stale_revoked_cutoff = now - timedelta(days=30)

    async with AsyncSessionLocal() as db:
        # 1. Anonymize enquiries past retention period
        stmt = (
            update(Enquiry)
            .where(Enquiry.created_at < retention_cutoff, Enquiry.anonymized_at.is_(None))
            .values(
                name="[Redacted]",
                phone="[Redacted]",
                email="redacted@matsalya.local",
                message=None,
                notes=None,
                anonymized_at=now,
            )
        )
        enquiry_res = cast(CursorResult[Any], await db.execute(stmt))

        # 2. Purge expired tokens and tokens revoked > 30 days ago
        token_stmt = delete(RefreshToken).where(
            or_(
                RefreshToken.expires_at < now,
                and_(
                    RefreshToken.revoked_at.is_not(None),
                    RefreshToken.revoked_at < stale_revoked_cutoff,
                ),
            )
        )
        token_res = cast(CursorResult[Any], await db.execute(token_stmt))

        # 3. Rate-limit counters hold visitors' IP addresses and are only needed for minutes
        bucket_stmt = delete(RateLimitBucket).where(
            RateLimitBucket.window_start < now - RATE_LIMIT_KEEP
        )
        bucket_res = cast(CursorResult[Any], await db.execute(bucket_stmt))
        await db.commit()

        print(
            f"Retention complete: {enquiry_res.rowcount} enquiries anonymized, "
            f"{token_res.rowcount} stale tokens purged, "
            f"{bucket_res.rowcount} old rate-limit counters deleted."
        )


async def seed(only: str = "all"):
    print(f"Executing: seed (dataset: {only})...")
    from app.seed import run_seed

    added = await run_seed(only=only)
    for table, count in added.items():
        print(f"  {table}: {count} added")
    print("Seed complete. Re-running only adds rows that are missing.")


def main():
    parser = argparse.ArgumentParser(description="Matsalya IVF Hospital CLI Tools (v5.0)")
    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    # create-admin
    create_parser = subparsers.add_parser("create-admin", help="Create the initial admin user")
    create_parser.add_argument("--email", required=False, help="Administrator email address")
    create_parser.add_argument("--password", required=False, help="Administrator password")
    create_parser.add_argument("--name", required=False, help="Administrator full name")
    create_parser.add_argument(
        "--role", choices=sorted(ROLE_PERMISSIONS), default="admin", help="Role (default: admin)"
    )

    # reset-password
    reset_parser = subparsers.add_parser("reset-password", help="Reset an administrator password")
    reset_parser.add_argument("--email", required=False, help="Administrator email address")
    reset_parser.add_argument("--new-password", required=False, help="New administrator password")

    subparsers.add_parser(
        "retry-notifications", help="Retry failed email notifications (run every 5 min)"
    )
    subparsers.add_parser(
        "purge-expired-enquiries", help="Anonymize expired enquiries and purge stale tokens (daily)"
    )
    # seed
    seed_parser = subparsers.add_parser(
        "seed", help="Populate the database with sample development data"
    )
    seed_parser.add_argument(
        "--only",
        choices=[
            "all",
            "admin",
            "users",
            "media",
            "treatments",
            "pages",
            "stories",
            "enquiries",
            "events",
            "redirects",
            "reviews",
        ],
        default="all",
        help="Seed only a specific dataset (default: all)",
    )

    args = parser.parse_args()

    if args.command == "create-admin":
        asyncio.run(create_admin(args.email, args.password, args.name, args.role))
    elif args.command == "reset-password":
        asyncio.run(reset_password(args.email, args.new_password))
    elif args.command == "retry-notifications":
        asyncio.run(retry_notifications())
    elif args.command == "purge-expired-enquiries":
        asyncio.run(purge_expired_enquiries())
    elif args.command == "seed":
        asyncio.run(seed(args.only))
    else:
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
