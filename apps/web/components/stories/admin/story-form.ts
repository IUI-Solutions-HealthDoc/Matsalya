import type { MediaItem } from "@/components/media/media-types";
import { toEmbedUrl } from "@/components/stories/story-video";
import type { StoryAdmin } from "./types";

// Form fields are kept the way inputs give them to us (strings, booleans)
export interface StoryFormValues {
  title: string;
  slug: string;
  patientNames: string;
  treatmentId: string; // "" means none
  content: unknown; // Tiptap JSON
  videoUrl: string;
  isFeatured: boolean;
  media: MediaItem | null;
  consentObtained: boolean;
  consentDate: string; // yyyy-mm-dd or ""
  consentNote: string;
}
export type StoryFormErrors = Partial<Record<keyof StoryFormValues, string>>;

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED_SLUGS = ["admin", "preview"]; // same as the API: /success-stories/preview is the admin preview

export function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function initialValues(story: StoryAdmin | null): StoryFormValues {
  return {
    title: story?.title ?? "",
    slug: story?.slug ?? "",
    patientNames: story?.patient_names ?? "",
    treatmentId: story?.treatment_id ?? "",
    content: story?.content ?? null,
    videoUrl: story?.video_url ?? "",
    isFeatured: story?.is_featured ?? false,
    media: (story?.featured_media as MediaItem | null | undefined) ?? null,
    consentObtained: story?.consent_obtained ?? false,
    consentDate: story?.consent_date ?? "",
    consentNote: story?.consent_note ?? "",
  };
}

/** True if the Tiptap document holds any non-blank text. Same check the API makes on publish. */
export function hasText(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(hasText);
  if (!node || typeof node !== "object") return false;
  const { text, content } = node as { text?: unknown; content?: unknown };
  return (typeof text === "string" && text.trim() !== "") || hasText(content);
}

/** Same limits as the API, so most mistakes are caught before saving. */
export function validate(v: StoryFormValues): StoryFormErrors {
  const errors: StoryFormErrors = {};
  if (!v.title.trim()) errors.title = "Please enter a title.";
  else if (v.title.trim().length > 255) errors.title = "Keep the title under 255 characters.";
  if (!SLUG_PATTERN.test(v.slug) || v.slug.length > 255) {
    errors.slug = "Use lowercase words joined by hyphens, e.g. meera-and-arjun.";
  }
  else if (RESERVED_SLUGS.includes(v.slug)) errors.slug = `The address "${v.slug}" is reserved. Please choose another one.`;
  if (v.patientNames.trim().length > 255) errors.patientNames = "Keep names under 255 characters.";
  if (v.videoUrl.trim() && !toEmbedUrl(v.videoUrl.trim())) {
    errors.videoUrl = "Use a YouTube or Vimeo link.";
  }
  if (v.consentNote.trim().length > 2000) errors.consentNote = "Keep the note under 2000 characters.";
  return errors;
}

/** The fields as the API expects them. */
export function toBody(v: StoryFormValues) {
  return {
    title: v.title.trim(),
    slug: v.slug,
    patient_names: v.patientNames.trim() || null,
    treatment_id: v.treatmentId || null,
    content: (v.content as Record<string, unknown> | null) ?? null,
    video_url: v.videoUrl.trim() || null,
    is_featured: v.isFeatured,
    featured_media_id: v.media?.id ?? null,
    consent_obtained: v.consentObtained,
    consent_date: v.consentDate || null,
    consent_note: v.consentNote.trim() || null,
  };
}
export type StoryBody = ReturnType<typeof toBody>;

/** Only the fields that differ from the saved story, so a live story gets no empty draft. */
export function changedFields(body: StoryBody, saved: StoryBody): Partial<StoryBody> {
  const changes: Partial<StoryBody> = {};
  for (const key of Object.keys(body) as (keyof StoryBody)[]) {
    if (JSON.stringify(body[key]) !== JSON.stringify(saved[key])) {
      (changes as Record<string, unknown>)[key] = body[key];
    }
  }
  return changes;
}
