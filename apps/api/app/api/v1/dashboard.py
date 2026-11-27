from collections import defaultdict
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import case, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import permissions
from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.base import utc_now
from app.models.blog_post import BlogPost
from app.models.conversion_event import ConversionEvent
from app.models.enquiry import Enquiry
from app.models.media import Media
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
    current_user: Annotated[User, Depends(get_current_user)],
):
    can = permissions.permissions_for(current_user.role)
    # Enquiries hold patient details; call clicks are patients getting in touch, so they go together
    sees_enquiries = permissions.ENQUIRIES in can
    sees_content = permissions.CONTENT in can
    sees_media = permissions.MEDIA in can

    now = utc_now()
    fourteen_days_ago = now - timedelta(
        days=13, hours=now.hour, minutes=now.minute, seconds=now.second
    )

    # 1. KPIs (None = this viewer can't see that area)
    new_enquiries_count = unnotified_enquiries_count = call_clicks_14d_count = None
    if sees_enquiries:
        new_enquiries_count = await _count(
            db, select(func.count(Enquiry.id)).where(Enquiry.status == "new")
        )
        unnotified_enquiries_count = await _count(
            db,
            select(func.count(Enquiry.id)).where(
                Enquiry.notification_status.in_(["failed", "pending"])
            ),
        )
        call_clicks_14d_count = await _count(
            db,
            select(func.count(ConversionEvent.id)).where(
                ConversionEvent.channel == "phone_call",
                ConversionEvent.created_at >= fourteen_days_ago,
            ),
        )

    drafts_and_pending_count = None
    if sees_content:
        blog_drafts = await _count(
            db,
            select(func.count(BlogPost.id)).where(
                or_(BlogPost.status == "draft", BlogPost.pending_changes.is_not(None)),
                BlogPost.deleted_at.is_(None),
            ),
        )
        treatment_drafts = await _count(
            db,
            select(func.count(Treatment.id)).where(
                or_(Treatment.status == "draft", Treatment.pending_changes.is_not(None)),
                Treatment.deleted_at.is_(None),
            ),
        )
        drafts_and_pending_count = blog_drafts + treatment_drafts

    kpis = DashboardKPIs(
        new_enquiries_count=new_enquiries_count,
        unnotified_enquiries_count=unnotified_enquiries_count,
        call_clicks_14d_count=call_clicks_14d_count,
        drafts_and_pending_count=drafts_and_pending_count,
    )

    # 2. Recent enquiries to follow up, and 3. call button clicks over 14 days
    recent_enquiries = call_clicks_chart = None
    if sees_enquiries:
        recent_enquiries_stmt = (
            select(Enquiry)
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
            clicks_by_date[created_at.strftime("%Y-%m-%d")] += 1

        call_clicks_chart = []
        start_date = (now - timedelta(days=13)).date()
        for i in range(14):
            cur_date = start_date + timedelta(days=i)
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
            select(func.count(Enquiry.id)).where(Enquiry.notification_status == "failed"),
        )
        if failed_emails > 0:
            needs_attention.append(
                NeedsAttentionItem(
                    category="email_failed",
                    title=f"{failed_emails} clinic notification{'s' if failed_emails > 1 else ''} not sent",
                    description="Clinic alert emails failed to send. Automated retries run every 5 minutes.",
                    action_label="Open Enquiries",
                    action_url="/admin/enquiries",
                    severity="critical",
                    count=failed_emails,
                )
            )

    if sees_content:
        unpublished_blog_drafts = await _count(
            db,
            select(func.count(BlogPost.id)).where(
                BlogPost.status == "draft",
                BlogPost.deleted_at.is_(None),
            ),
        )
        if unpublished_blog_drafts > 0:
            needs_attention.append(
                NeedsAttentionItem(
                    category="draft_pending",
                    title=f"{unpublished_blog_drafts} blog post draft{'s' if unpublished_blog_drafts > 1 else ''} not live",
                    description="Draft articles awaiting review and publication.",
                    action_label="Review Blog",
                    action_url="/admin/blog",
                    severity="warning",
                    count=unpublished_blog_drafts,
                )
            )

        blog_pending_edits = await _count(
            db,
            select(func.count(BlogPost.id)).where(
                BlogPost.status == "published",
                BlogPost.pending_changes.is_not(None),
                BlogPost.deleted_at.is_(None),
            ),
        )
        if blog_pending_edits > 0:
            needs_attention.append(
                NeedsAttentionItem(
                    category="draft_pending",
                    title=f"{blog_pending_edits} published post{'s' if blog_pending_edits > 1 else ''} with pending edits",
                    description="Live articles have saved drafts that need to be published.",
                    action_label="Publish Changes",
                    action_url="/admin/blog",
                    severity="warning",
                    count=blog_pending_edits,
                )
            )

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
