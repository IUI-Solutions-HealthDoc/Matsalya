export interface EnquiryItem {
  id: string;
  type: string;
  name: string;
  phone: string;
  email: string;
  preferred_language: string;
  message?: string | null;
  status: string;
  notes?: string | null;
  source: string;
  source_page: string;
  consent_given_at: string;
  consent_policy_version: number;
  anonymized_at?: string | null;
  created_at: string;
}

