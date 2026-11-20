import type { MediaItem } from "@/components/media/media-types";
import { hasText } from "@/lib/rich-text";
import type { PageAdmin } from "./types";

// Same as the API's GALLERY_PAGES: the public pages that show a photo gallery
export const GALLERY_PAGES = ["about", "facility"];
export const MAX_GALLERY_PHOTOS = 50;
// Same as the API's PAGES_WITH_SECTIONS: pages with "How it works" steps
export const STEP_PAGES = ["second-opinion"];
// Pages whose text is written in the website code: the admin edits only their search engine details.
// (Second Opinion's questions are edited in Admin → FAQs; its stored steps are kept but no longer shown.)
export const SEO_ONLY_PAGES = ["second-opinion"];
export const MAX_STEPS = 6;

export interface Step {
  title: string;
  description: string;
}

export interface GalleryPhoto {
  media: MediaItem;
  caption: string;
}

// Form fields are kept the way inputs give them to us (strings)
export interface PageFormValues {
  title: string;
  body: unknown; // Tiptap JSON
  metaTitle: string;
  metaDescription: string;
  reviewedBy: string; // legal pages only
  reviewedOn: string; // yyyy-mm-dd or "", legal pages only
  gallery: GalleryPhoto[]; // About and Facility only, in display order
  steps: Step[]; // Second Opinion only, in order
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
    gallery: (page?.gallery ?? []).map((photo) => ({
      media: photo.media as MediaItem,
      caption: photo.caption ?? "",
    })),
    steps: page?.sections?.steps ?? [],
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
  if (v.steps.some((s) => !s.title.trim() || !s.description.trim())) {
    errors.steps = "Each step needs a title and a description.";
  }
  return errors;
}

/** Publishing also needs the page text (the API refuses an empty page). */
export function validateForPublish(v: PageFormValues): PageFormErrors {
  const errors = validate(v);
  if (!hasText(v.body)) errors.body = "Write the page content before publishing it.";
  return errors;
}

/** What the page allows besides its text: legal review details, a gallery, or steps. */
export interface PageKind {
  isLegal: boolean;
  hasGallery: boolean;
  hasSteps: boolean;
  seoOnly: boolean;
}

export function pageKind(page: PageAdmin | null): PageKind {
  const slug = page?.slug ?? "";
  const seoOnly = SEO_ONLY_PAGES.includes(slug);
  return {
    isLegal: page?.is_legal ?? false,
    hasGallery: GALLERY_PAGES.includes(slug),
    hasSteps: STEP_PAGES.includes(slug) && !seoOnly,
    seoOnly,
  };
}

/** The fields as the API expects them. Legal review, gallery and steps fields only where allowed. */
export function toBody(v: PageFormValues, { isLegal, hasGallery, hasSteps }: PageKind) {
  return {
    title: v.title.trim(),
    body: (v.body as Record<string, unknown> | null) ?? null,
    meta_title: v.metaTitle.trim() || null,
    meta_description: v.metaDescription.trim() || null,
    ...(isLegal && {
      legal_reviewed_by: v.reviewedBy.trim() || null,
      legal_reviewed_at: v.reviewedOn ? `${v.reviewedOn}T00:00:00Z` : null,
    }),
    ...(hasGallery && {
      gallery: v.gallery.map((photo) => ({ media_id: photo.media.id, caption: photo.caption.trim() || null })),
    }),
    ...(hasSteps && {
      sections: { steps: v.steps.map((s) => ({ title: s.title.trim(), description: s.description.trim() })) },
    }),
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
