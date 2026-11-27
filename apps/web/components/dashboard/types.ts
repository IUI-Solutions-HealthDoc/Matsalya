/** A count is null when the viewer's role can't see that area (e.g. an editor and enquiries). */
export interface DashboardKPIs {
  new_enquiries_count: number | null;
  unnotified_enquiries_count: number | null;
  call_clicks_14d_count: number | null;
  drafts_and_pending_count: number | null;
  blog_drafts_count?: number | null;
  treatment_drafts_count?: number | null;
  story_drafts_count?: number | null;
  page_drafts_count?: number | null;
  stat_drafts_count?: number | null;
}

export interface DashboardEnquiryItem {
  id: string;
  name: string;
  phone: string;
  email: string;
  source_page: string;
  created_at: string;
  status: string;
  notification_status: string;
}

export interface CallClickDay {
  date: string;
  label: string;
  count: number;
}

export interface NeedsAttentionItem {
  category: string;
  title: string;
  description: string;
  action_label: string;
  action_url: string;
  severity: "critical" | "warning" | "info" | string;
  count: number;
}

export interface DashboardSummaryData {
  kpis: DashboardKPIs;
  recent_enquiries: DashboardEnquiryItem[] | null; // null without enquiry access
  call_clicks_chart: CallClickDay[] | null; // null without enquiry access
  needs_attention: NeedsAttentionItem[];
}

