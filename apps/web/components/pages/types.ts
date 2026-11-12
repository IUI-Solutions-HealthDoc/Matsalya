/** A published static page from GET /api/v1/pages/{slug}. */
export interface StaticPage {
  slug: string;
  title: string;
  body: unknown; // Tiptap rich text JSON, rendered with RichTextRenderer
  sections: unknown[] | null;
  version: number;
  is_legal: boolean;
  meta_title: string | null;
  meta_description: string | null;
  published_at: string | null;
  updated_at: string;
}
