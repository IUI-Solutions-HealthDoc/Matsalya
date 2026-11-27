import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DashboardKPIs(BaseModel):
    """A count is null when the viewer's role can't see that area (e.g. an editor and enquiries)."""

    new_enquiries_count: int | None
    unnotified_enquiries_count: int | None
    call_clicks_14d_count: int | None
    drafts_and_pending_count: int | None
    blog_drafts_count: int | None = None
    treatment_drafts_count: int | None = None
    story_drafts_count: int | None = None
    page_drafts_count: int | None = None
    stat_drafts_count: int | None = None


class DashboardEnquiryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    phone: str
    email: str
    source_page: str
    created_at: datetime
    status: str
    notification_status: str


class CallClickDay(BaseModel):
    date: str
    label: str
    count: int


class NeedsAttentionItem(BaseModel):
    category: str
    title: str
    description: str
    action_label: str
    action_url: str
    severity: str
    count: int = 1


class DashboardSummaryData(BaseModel):
    kpis: DashboardKPIs
    recent_enquiries: list[DashboardEnquiryItem] | None  # null without enquiry access
    call_clicks_chart: list[CallClickDay] | None  # null without enquiry access
    needs_attention: list[NeedsAttentionItem]  # only items the viewer can act on
