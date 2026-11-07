export interface MediaItem {
  id: string;
  filename: string;
  url: string;
  key: string;
  kind: "image" | "document";
  alt_text: string | null;
  mime_type: string;
  size: number;
  width: number | null;
  height: number | null;
  uploaded_by: string | null;
  created_at: string;
  reference_count?: number;
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total: number;
}

export interface MediaListResponse {
  data: MediaItem[];
  meta: PaginationMeta;
}

export type MediaKindFilter = "all" | "image" | "document";

