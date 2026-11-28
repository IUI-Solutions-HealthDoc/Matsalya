import type { MediaItem } from "@/components/media/media-types";

export interface BlogPostItem {
  id: string;
  slug: string;
  title: string;
  excerpt?: string | null;
  content?: any;
  cover_media_id?: string | null;
  cover_media?: MediaItem | null;
  category: string;
  author_name?: string | null;
  display_author: string;
  meta_title?: string | null;
  meta_description?: string | null;
  status: string; // 'draft' | 'published'
  published_at?: string | null;
  has_pending_changes?: boolean; // admin only: a live post with saved edits not yet published
  lock_version: number;
  created_at: string;
  updated_at: string;
}

export const BLOG_CATEGORIES: { value: string; label: string }[] = [
  { value: "ivf_basics", label: "IVF Basics & Science" },
  { value: "fertility_wellness", label: "Fertility & Lifestyle" },
  { value: "treatments", label: "Treatments & Protocols" },
  { value: "patient_guide", label: "Patient Guides" },
  { value: "male_fertility", label: "Male Fertility" },
];

export function getCategoryLabel(cat: string): string {
  const found = BLOG_CATEGORIES.find((c) => c.value === cat.toLowerCase());
  return found ? found.label : cat.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

