import type { components } from "@packages/api-client";
import type { MediaItem } from "@/components/media/media-types";
import { hasText } from "@/components/stories/admin/story-form";
import type { TreatmentGroupKey } from "@/lib/treatment-groups";

/** A row in /admin/treatments, and one treatment in the editor. Values include unpublished edits. */
export type TreatmentAdminListItem = components["schemas"]["TreatmentAdminListItem"];
export type TreatmentAdmin = components["schemas"]["TreatmentAdmin"];
export type WhoItsForItem = components["schemas"]["WhoItsForItem"];
export type ProcessStep = components["schemas"]["ProcessStep"];

export interface TreatmentFormValues {
  title: string;
  slug: string;
  shortDescription: string;
  category: TreatmentGroupKey | ""; // "" = no group yet: a draft can be saved, but not published
  media: MediaItem | null;
  body: unknown; // Tiptap JSON
  whoItsFor: WhoItsForItem[];
  steps: ProcessStep[];
  metaTitle: string;
  metaDescription: string;
}
export type TreatmentFormErrors = Partial<Record<keyof TreatmentFormValues, string>>;

export function initialValues(t: TreatmentAdmin | null): TreatmentFormValues {
  return {
    title: t?.title ?? "",
    slug: t?.slug ?? "",
    shortDescription: t?.short_description ?? "",
    category: (t?.category as TreatmentGroupKey | null | undefined) ?? "",
    media: (t?.featured_media as MediaItem | null | undefined) ?? null,
    body: t?.body ?? null,
    whoItsFor: t?.who_its_for ?? [],
    steps: t?.process_steps ?? [],
    metaTitle: t?.meta_title ?? "",
    metaDescription: t?.meta_description ?? "",
  };
}

/** Same limits as the API, so most mistakes are caught before saving. */
export function validate(v: TreatmentFormValues): TreatmentFormErrors {
  const errors: TreatmentFormErrors = {};
  if (!v.title.trim()) errors.title = "Please enter a title.";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.slug)) errors.slug = "Use lowercase words joined by hyphens, e.g. ivf.";
  if (v.shortDescription.length > 500) errors.shortDescription = "Keep it under 500 characters.";
  if (v.whoItsFor.some((i) => !i.title.trim() || !i.text.trim())) errors.whoItsFor = "Fill in or remove empty items.";
  if (v.steps.some((s) => !s.title.trim() || !s.description.trim())) errors.steps = "Each step needs a title and a description.";
  if (v.metaDescription.length > 500) errors.metaDescription = "Keep it under 500 characters.";
  return errors;
}

/** What's still needed before publishing. Same rules the API checks. */
export function missingForPublish(v: TreatmentFormValues): string[] {
  const checks: [string, unknown][] = [
    ["a title", v.title.trim()],
    ["a short description", v.shortDescription.trim()],
    ["the Overview text (the main text box, under Group)", hasText(v.body)],
    ["at least one process step", v.steps.length],
    ["a Group", v.category],
  ];
  return checks.filter(([, ok]) => !ok).map(([name]) => name);
}

/** The fields as the API expects them. */
export function toBody(v: TreatmentFormValues) {
  return {
    title: v.title.trim(),
    slug: v.slug,
    short_description: v.shortDescription.trim() || null,
    category: v.category || null,
    featured_media_id: v.media?.id ?? null,
    body: (v.body as Record<string, unknown> | null) ?? null,
    who_its_for: v.whoItsFor,
    process_steps: v.steps.map((s) => ({ ...s, duration: s.duration?.trim() || null })),
    meta_title: v.metaTitle.trim() || null,
    meta_description: v.metaDescription.trim() || null,
  };
}
export type TreatmentBody = ReturnType<typeof toBody>;

/** Only the fields that differ from the saved treatment, so a live one gets no empty draft. */
export function changedFields(body: TreatmentBody, saved: TreatmentBody): Partial<TreatmentBody> {
  return Object.fromEntries(
    Object.entries(body).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(saved[k as keyof TreatmentBody]))
  );
}
