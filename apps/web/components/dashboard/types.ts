export interface DashboardKPIs {
  new_enquiries_count: number;
  unnotified_enquiries_count: number;
  call_clicks_14d_count: number;
  drafts_and_pending_count: number;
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
  recent_enquiries: DashboardEnquiryItem[];
  call_clicks_chart: CallClickDay[];
  needs_attention: NeedsAttentionItem[];
}

