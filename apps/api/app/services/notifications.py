import logging
from datetime import datetime

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.base import utc_now
from app.models.enquiry import Enquiry

logger = logging.getLogger(__name__)


class NotificationService:
    """
    Handles automated patient auto-replies and clinic staff alerts.
    Strictly complies with DPDP Act and medical privacy guidelines:
    NEVER logs free-text medical messages, and NEVER sends free-text messages via email.
    """

    async def send_auto_reply(self, enquiry: Enquiry) -> bool:
        """
        Sends an automated booking confirmation email to the visitor.
        """
        if not enquiry.email or not enquiry.email.strip():
            logger.info("Skipping auto-reply: no email address provided for enquiry %s", enquiry.id)
            return False

        subject = "Consultation Request Received - Matsalya IVF Hospital"
        body = (
            f"Dear {enquiry.name},\n\n"
            "Thank you for contacting Matsalya IVF Hospital. We have received your request for a fertility consultation.\n\n"
            f"Our clinical coordination team will telephone you at {enquiry.phone} shortly to discuss convenient timings and answer your questions.\n\n"
            "If you need immediate assistance or wish to reach us directly, please call our clinic helpline at +91 98765 43210.\n\n"
            "Warm regards,\n"
            "Clinical Coordination Team\n"
            "Matsalya IVF Hospital, Noida\n"
            "https://matsalya.com\n"
        )

        return await self._dispatch_email(
            from_addr=settings.AUTO_REPLY_FROM,
            to_addr=enquiry.email,
            subject=subject,
            body=body,
        )

    async def send_clinic_notification(self, enquiry: Enquiry) -> bool:
        """
        Alerts the hospital clinical coordination team of a new website lead.
        Notice: Free-text message is deliberately excluded to protect patient privacy.
        """
        subject = f"[New Lead] Consultation Request: {enquiry.name} ({enquiry.preferred_language})"
        body = (
            "A new consultation request has been submitted through the Matsalya IVF website:\n\n"
            f"• Patient Name: {enquiry.name}\n"
            f"• Phone Number: {enquiry.phone}\n"
            f"• Email Address: {enquiry.email if enquiry.email and enquiry.email.strip() else 'Not provided'}\n"
            f"• Preferred Language: {enquiry.preferred_language}\n"
            f"• Source Page: {enquiry.source_page}\n"
            f"• Consent Policy: Version {enquiry.consent_policy_version} (Given at {enquiry.consent_given_at.isoformat() if isinstance(enquiry.consent_given_at, datetime) else enquiry.consent_given_at})\n\n"
            "SECURITY NOTICE (DPDP Act):\n"
            "To safeguard patient privacy, clinical notes and message text are not transmitted over plain email.\n"
            "Please log in to the secure Matsalya Admin Portal to view and update this enquiry:\n"
            f"{settings.FRONTEND_URL}/admin/enquiries\n"
        )

        return await self._dispatch_email(
            from_addr=settings.EMAIL_FROM_ADDRESS,
            to_addr=settings.NOTIFY_EMAIL_TO,
            subject=subject,
            body=body,
        )

    async def process_enquiry_notifications(self, enquiry: Enquiry) -> None:
        """
        Dispatches both auto-reply and clinic alert, recording delivery status on the model.
        """
        enquiry.notification_attempts += 1
        now = utc_now()

        try:
            # 1. Send auto reply to visitor (only if not already sent)
            if enquiry.auto_reply_sent_at is None:
                auto_reply_ok = await self.send_auto_reply(enquiry)
                if auto_reply_ok:
                    enquiry.auto_reply_sent_at = now

            # 2. Send clinic team notification
            clinic_ok = await self.send_clinic_notification(enquiry)
            if clinic_ok:
                enquiry.notified_at = now
                enquiry.notification_status = "sent"
                enquiry.last_notification_error = None
            else:
                enquiry.notification_status = "failed"
                enquiry.last_notification_error = "Clinic notification dispatch failed"
        except (httpx.HTTPError, OSError, RuntimeError) as exc:
            logger.warning(
                "Failed to send enquiry notification emails for ID %s: %s",
                enquiry.id,
                type(exc).__name__,
            )
            enquiry.notification_status = "failed"
            enquiry.last_notification_error = str(exc)[:500]

    async def retry_pending_notifications(
        self, db: AsyncSession, max_attempts: int = 5
    ) -> dict[str, int]:
        """
        Retries failed or pending clinic notifications for non-spam, non-anonymized enquiries
        under the max_attempts threshold.
        """
        stmt = (
            select(Enquiry)
            .where(
                Enquiry.notification_status.in_(["failed", "pending"]),
                Enquiry.status != "spam",
                Enquiry.anonymized_at.is_(None),
                Enquiry.notification_attempts < max_attempts,
            )
            .order_by(Enquiry.created_at.asc())
            .with_for_update(skip_locked=True)
        )
        enquiries = (await db.execute(stmt)).scalars().all()
        sent = 0
        failed = 0
        for enquiry in enquiries:
            await self.process_enquiry_notifications(enquiry)
            if enquiry.notification_status == "sent":
                sent += 1
            else:
                failed += 1
        if enquiries:
            await db.commit()
        return {"retried": len(enquiries), "sent": sent, "failed": failed}

    async def _dispatch_email(self, from_addr: str, to_addr: str, subject: str, body: str) -> bool:
        """
        Dispatches email using the configured provider, or mocks in dev/test.
        """
        # If in development, testing, or mock key configured
        if settings.EMAIL_PROVIDER_KEY in ("mock-email-key", "", "test"):
            logger.info(
                "Mock Email Dispatched: [%s] -> %s (Subject: '%s')", from_addr, to_addr, subject
            )
            return True

        # In production with an email provider API (e.g., Resend / SendGrid / Postmark)
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                # Standard SMTP/API dispatch placeholder for production provider
                resp = await client.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {settings.EMAIL_PROVIDER_KEY}"},
                    json={
                        "from": from_addr,
                        "to": [to_addr],
                        "subject": subject,
                        "text": body,
                    },
                )
                return resp.status_code in (200, 201, 202)
        except (httpx.HTTPError, OSError) as exc:
            logger.error("Email provider error: %s", exc)
            return False


notification_service = NotificationService()
