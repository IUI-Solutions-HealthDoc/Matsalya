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


async def publish_scheduled():
    print("Executing: publish-scheduled...")
    print("Scheduled publishing job ready for implementation.")


async def purge_expired_enquiries():
    print("Executing: purge-expired-enquiries...")
    print("Enquiry anonymization job ready for implementation.")


def main():
    parser = argparse.ArgumentParser(description="Matsalya IVF Hospital CLI Tools")
    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    subparsers.add_parser("create-admin", help="Create the initial admin user")
    subparsers.add_parser("reset-password", help="Reset an administrator password")
    subparsers.add_parser("retry-notifications", help="Retry failed email notifications")
    subparsers.add_parser("publish-scheduled", help="Publish content items scheduled for now")
    subparsers.add_parser("purge-expired-enquiries", help="Anonymize closed and spam enquiries")

    args = parser.parse_args()

    commands = {
        "create-admin": create_admin,
        "reset-password": reset_password,
        "retry-notifications": retry_notifications,
        "publish-scheduled": publish_scheduled,
        "purge-expired-enquiries": purge_expired_enquiries,
    }

    if args.command in commands:
        asyncio.run(commands[args.command]())
    else:
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()

