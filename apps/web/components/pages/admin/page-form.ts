import { hasText } from "@/lib/rich-text";
import type { PageAdmin } from "./types";

// Form fields are kept the way inputs give them to us (strings)
export interface PageFormValues {
  title: string;
  body: unknown; // Tiptap JSON
  metaTitle: string;
  metaDescription: string;
  reviewedBy: string; // legal pages only
  reviewedOn: string; // yyyy-mm-dd or "", legal pages only
}
export type PageFormErrors = Partial<Record<keyof PageFormValues, string>>;

export function initialValues(page: PageAdmin | null): PageFormValues {
  return {
    title: page?.title ?? "",
    body: page?.body ?? null,
    metaTitle: page?.meta_title ?? "",
    metaDescription: page?.meta_description ?? "",
    reviewedBy: page?.legal_reviewed_by ?? "",
    reviewedOn: page?.legal_reviewed_at?.slice(0, 10) ?? "",
  };
}

/** Same limits as the API, so most mistakes are caught before saving. */
export function validate(v: PageFormValues): PageFormErrors {
  const errors: PageFormErrors = {};
  if (!v.title.trim()) errors.title = "Please enter a title.";
  else if (v.title.trim().length > 255) errors.title = "Keep the title under 255 characters.";
  if (v.metaTitle.trim().length > 255) errors.metaTitle = "Keep the SEO title under 255 characters.";
  if (v.metaDescription.trim().length > 500) {
    errors.metaDescription = "Keep the SEO description under 500 characters.";
  }
  if (v.reviewedBy.trim().length > 255) errors.reviewedBy = "Keep the name under 255 characters.";
  return errors;
}

/** Publishing also needs the page text (the API refuses an empty page). */
export function validateForPublish(v: PageFormValues): PageFormErrors {
  const errors = validate(v);
  if (!hasText(v.body)) errors.body = "Write the page content before publishing it.";
  return errors;
}

/** The fields as the API expects them. Legal review fields are sent only for legal pages. */
export function toBody(v: PageFormValues, isLegal: boolean) {
  const body = {
    title: v.title.trim(),
    body: (v.body as Record<string, unknown> | null) ?? null,
    meta_title: v.metaTitle.trim() || null,
    meta_description: v.metaDescription.trim() || null,
  };
  if (!isLegal) return body;
  return {
    ...body,
    legal_reviewed_by: v.reviewedBy.trim() || null,
    legal_reviewed_at: v.reviewedOn ? `${v.reviewedOn}T00:00:00Z` : null,
  };
}
export type PageBody = ReturnType<typeof toBody>;

/** Only the fields that differ from the saved page, so a live page gets no empty draft. */
export function changedFields(body: PageBody, saved: PageBody): Partial<PageBody> {
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (JSON.stringify(value) !== JSON.stringify(saved[key as keyof PageBody])) changes[key] = value;
  }
  return changes as Partial<PageBody>;
}
