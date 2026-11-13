import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DashboardKPIs(BaseModel):
    new_enquiries_count: int
    unnotified_enquiries_count: int
    call_clicks_14d_count: int
    drafts_and_pending_count: int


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
    recent_enquiries: list[DashboardEnquiryItem]
    call_clicks_chart: list[CallClickDay]
    needs_attention: list[NeedsAttentionItem]
