from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime, time, timedelta, timezone
from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy import and_, case, desc, func, or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions
from app.core.auth import get_ready_user
from app.core.database import get_db
from app.models.base import utc_now
from app.models.blog_post import BlogPost
from app.models.conversion_event import ConversionEvent
from app.models.enquiry import Enquiry
from app.models.media import Media
from app.models.page import Page
from app.models.site_stat import SiteStat
from app.models.success_story import SuccessStory
from app.models.treatment import Treatment
from app.models.user import User
from app.schemas.common import DataEnvelope
from app.schemas.dashboard import (
    CallClickDay,
    DashboardEnquiryItem,
    DashboardKPIs,
    DashboardSummaryData,
    NeedsAttentionItem,
)

router = APIRouter()


@dataclass(frozen=True)
class _ContentArea:
    kpi_field: str
    model: Any
    singular: str
    plural: str
    review_label: str
    url: str


_CONTENT_AREAS = (
    _ContentArea(
        "blog_drafts_count", BlogPost, "blog post", "blog posts", "Review Blog", "/admin/blog"
    ),
    _ContentArea(
        "treatment_drafts_count",
        Treatment,
        "treatment",
        "treatments",
        "Review Treatments",
        "/admin/treatments",
    ),
    _ContentArea(
        "story_drafts_count",
        SuccessStory,
        "patient story",
        "patient stories",
        "Review Stories",
        "/admin/stories",
    ),
    _ContentArea("page_drafts_count", Page, "page", "pages", "Review Pages", "/admin/pages"),
    _ContentArea(
        "stat_drafts_count", SiteStat, "site stat", "site stats", "Review Stats", "/admin/stats"
    ),
)


def _has_real_pending_changes(model: Any):
    # Guard against JSONB 'null' left by earlier writes without none_as_null=True
    return and_(
        model.pending_changes.is_not(None),
        model.pending_changes != text("'null'::jsonb"),
    )


async def _count(db: AsyncSession, stmt) -> int:
    return await db.scalar(stmt) or 0


@router.get(
    "/summary",
    response_model=DataEnvelope[DashboardSummaryData],
    summary="Get admin dashboard summary metrics",
    description=(
        "Aggregates enquiry statistics, call clicks, drafts, and actionable alerts. Open to all"
        " staff; each part is only filled in for roles that can see that area."
    ),
)
async def get_dashboard_summary(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_ready_user)],
):
    can = permissions.permissions_for(current_user.role)
    # Enquiries hold patient details; call clicks are patients getting in touch, so they go together
    sees_enquiries = permissions.ENQUIRIES in can
    sees_content = permissions.CONTENT in can
    sees_media = permissions.MEDIA in can

    ist = timezone(timedelta(hours=5, minutes=30), "IST")
    now_ist = utc_now().astimezone(ist)
    start_date_ist = (now_ist - timedelta(days=13)).date()
    fourteen_days_ago = datetime.combine(start_date_ist, time.min, tzinfo=ist).astimezone(UTC)

    # 1. KPIs (None = this viewer can't see that area)
    new_enquiries_count = unnotified_enquiries_count = call_clicks_14d_count = None
    if sees_enquiries:
        new_enquiries_count = await _count(
            db,
            select(func.count(Enquiry.id)).where(
                Enquiry.status == "new",
                Enquiry.anonymized_at.is_(None),
            ),
        )
        unnotified_enquiries_count = await _count(
            db,
            select(func.count(Enquiry.id)).where(
                Enquiry.notification_status.in_(["failed", "pending"]),
                Enquiry.status != "spam",
                Enquiry.anonymized_at.is_(None),
            ),
        )
        call_clicks_14d_count = await _count(
            db,
            select(func.count(ConversionEvent.id)).where(
                ConversionEvent.channel == "phone_call",
                ConversionEvent.created_at >= fourteen_days_ago,
            ),
        )

    content_counts: dict[str, int] = {}
    content_alerts: list[NeedsAttentionItem] = []
    drafts_and_pending_count = None
    if sees_content:
        total_waiting = 0
        for area in _CONTENT_AREAS:
            drafts = await _count(
                db,
                select(func.count(area.model.id)).where(
                    area.model.status == "draft",
                    area.model.deleted_at.is_(None),
                ),
            )
            pending_edits = await _count(
                db,
                select(func.count(area.model.id)).where(
                    area.model.status == "published",
                    _has_real_pending_changes(area.model),
                    area.model.deleted_at.is_(None),
                ),
            )
            area_total = drafts + pending_edits
            content_counts[area.kpi_field] = area_total
            total_waiting += area_total

            if drafts > 0:
                noun = area.singular if drafts == 1 else area.plural
                content_alerts.append(
                    NeedsAttentionItem(
                        category="draft_pending",
                        title=f"{drafts} {noun} draft{'s' if drafts > 1 else ''} not live",
                        description=f"Draft {area.plural} awaiting review and publication.",
                        action_label=area.review_label,
                        action_url=area.url,
                        severity="warning",
                        count=drafts,
                    )
                )
            if pending_edits > 0:
                noun = area.singular if pending_edits == 1 else area.plural
                content_alerts.append(
                    NeedsAttentionItem(
                        category="draft_pending",
                        title=f"{pending_edits} published {noun} with pending edits",
                        description=f"Live {area.plural} have saved edits that need to be published.",
                        action_label="Publish Changes",
                        action_url=area.url,
                        severity="warning",
                        count=pending_edits,
                    )
                )
        drafts_and_pending_count = total_waiting

    kpis = DashboardKPIs(
        new_enquiries_count=new_enquiries_count,
        unnotified_enquiries_count=unnotified_enquiries_count,
        call_clicks_14d_count=call_clicks_14d_count,
        drafts_and_pending_count=drafts_and_pending_count,
        **content_counts,
    )

    # 2. Recent enquiries to follow up, and 3. call button clicks over 14 days
    recent_enquiries = call_clicks_chart = None
    if sees_enquiries:
        recent_enquiries_stmt = (
            select(Enquiry)
            .where(
                Enquiry.status.in_(["new", "contacted"]),
                Enquiry.anonymized_at.is_(None),
            )
            .order_by(
                case((Enquiry.status == "new", 0), else_=1),
                desc(Enquiry.created_at),
            )
            .limit(5)
        )
        enquiries_res = await db.execute(recent_enquiries_stmt)
        recent_enquiries = [
            DashboardEnquiryItem.model_validate(e) for e in enquiries_res.scalars().all()
        ]

        events_stmt = select(ConversionEvent.created_at).where(
            ConversionEvent.channel == "phone_call",
            ConversionEvent.created_at >= fourteen_days_ago,
        )
        events_res = await db.execute(events_stmt)
        clicks_by_date: dict[str, int] = defaultdict(int)
        for created_at in events_res.scalars().all():
            created_utc = (
                created_at if created_at.tzinfo is not None else created_at.replace(tzinfo=UTC)
            )
            clicks_by_date[created_utc.astimezone(ist).strftime("%Y-%m-%d")] += 1

        call_clicks_chart = []
        for i in range(14):
            cur_date = start_date_ist + timedelta(days=i)
            date_str = cur_date.strftime("%Y-%m-%d")
            call_clicks_chart.append(
                CallClickDay(
                    date=date_str,
                    label=cur_date.strftime("%d %b"),
                    count=clicks_by_date[date_str],
                )
            )

    # 4. Needs attention: only what this viewer can act on
    needs_attention: list[NeedsAttentionItem] = []

    if sees_enquiries:
        failed_emails = await _count(
            db,
            select(func.count(Enquiry.id)).where(
                Enquiry.notification_status == "failed",
                Enquiry.status != "spam",
                Enquiry.anonymized_at.is_(None),
            ),
        )
        if failed_emails > 0:
            needs_attention.append(
                NeedsAttentionItem(
                    category="email_failed",
                    title=f"{failed_emails} clinic notification{'s' if failed_emails > 1 else ''} not sent",
                    description="Clinic alert emails failed to send. Automated retries run every 5 minutes (up to 5 attempts).",
                    action_label="Open Enquiries",
                    action_url="/admin/enquiries",
                    severity="critical",
                    count=failed_emails,
                )
            )

    if sees_content:
        needs_attention.extend(content_alerts)

    if sees_media:
        missing_alt_images = await _count(
            db,
            select(func.count(Media.id)).where(
                Media.kind == "image",
                or_(Media.alt_text.is_(None), Media.alt_text == ""),
            ),
        )
        if missing_alt_images > 0:
            needs_attention.append(
                NeedsAttentionItem(
                    category="missing_alt",
                    title=f"{missing_alt_images} image{'s' if missing_alt_images > 1 else ''} missing alt text",
                    description="Required for patient accessibility and clinical transparency.",
                    action_label="Fix in Media",
                    action_url="/admin/media",
                    severity="warning",
                    count=missing_alt_images,
                )
            )

    return DataEnvelope(
        data=DashboardSummaryData(
            kpis=kpis,
            recent_enquiries=recent_enquiries,
            call_clicks_chart=call_clicks_chart,
            needs_attention=needs_attention,
        )
    )
