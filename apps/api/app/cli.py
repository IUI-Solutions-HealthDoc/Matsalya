import argparse
import asyncio
import sys


async def create_admin():
    print("Executing: create-admin...")
    # Will prompt for email & password, hash password and create User with role='admin'
    print("Admin creation CLI ready for implementation.")


async def reset_password():
    print("Executing: reset-password...")
    print("Password reset CLI ready for implementation.")


async def retry_notifications():
    print("Executing: retry-notifications...")
    print("Notification retry job ready for implementation.")


async def purge_expired_enquiries():
    print("Executing: purge-expired-enquiries...")
    # Daily retention job: anonymizes expired enquiries, purges expired RefreshTokens and RateLimitBuckets
    print("Enquiry anonymization & token purge job ready for implementation.")


async def seed():
    print("Executing: seed...")
    # Imported here so the other commands don't load models and the media service
    from app.seed import run_seed

    added = await run_seed()
    for table, count in added.items():
        print(f"  {table}: {count} added")
    print("Seed complete. Re-running only adds rows that are missing.")


def main():
    parser = argparse.ArgumentParser(description="Matsalya IVF Hospital CLI Tools (v5.0)")
    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    subparsers.add_parser("create-admin", help="Create the initial admin user")
    subparsers.add_parser("reset-password", help="Reset an administrator password")
    subparsers.add_parser(
        "retry-notifications", help="Retry failed email notifications (run every 5 min)"
    )
    subparsers.add_parser(
        "purge-expired-enquiries", help="Anonymize expired enquiries and purge stale tokens (daily)"
    )
    subparsers.add_parser("seed", help="Populate the database with sample development data")

    args = parser.parse_args()

    commands = {
        "create-admin": create_admin,
        "reset-password": reset_password,
        "retry-notifications": retry_notifications,
        "purge-expired-enquiries": purge_expired_enquiries,
        "seed": seed,
    }

    if args.command in commands:
        asyncio.run(commands[args.command]())
    else:
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
