import type { components } from "@packages/api-client";

export type FaqAdmin = components["schemas"]["FAQAdmin"];

export interface TreatmentOption {
  id: string;
  title: string;
}

/** Same rule as the API: lowercase words joined by hyphens, e.g. "costs-and-payment". */
export const CATEGORY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Name of the treatment an FAQ is linked to, for the table and the editor. */
export function shownOnLabel(treatmentId: string | null, treatments: TreatmentOption[]) {
  if (!treatmentId) return "Global (FAQs page)";
  // The public treatments list leaves out drafts, so a draft treatment has no title here
  return treatments.find((t) => t.id === treatmentId)?.title ?? "Unpublished treatment";
}

/** FAQs can only be reordered within a group: same "Shown on" and same category. */
export function groupKey(faq: FaqAdmin) {
  return `${faq.treatment_id ?? "global"}:${faq.category}`;
}

export interface FaqGroup {
  key: string;
  shownOn: string;
  category: string;
  isGlobal: boolean;
  faqs: FaqAdmin[]; // in their saved order
}

/** Table groups: Global first, then treatments A–Z, then categories A–Z. */
export function groupForTable(faqs: FaqAdmin[], treatments: TreatmentOption[]): FaqGroup[] {
  const groups = new Map<string, FaqGroup>();
  for (const faq of [...faqs].sort((a, b) => a.order - b.order)) {
    const key = groupKey(faq);
    const group = groups.get(key) ?? {
      key,
      shownOn: shownOnLabel(faq.treatment_id, treatments),
      category: faq.category,
      isGlobal: !faq.treatment_id,
      faqs: [],
    };
    group.faqs.push(faq);
    groups.set(key, group);
  }
  return Array.from(groups.values()).sort(
    (a, b) =>
      Number(b.isGlobal) - Number(a.isGlobal) ||
      a.shownOn.localeCompare(b.shownOn) ||
      a.category.localeCompare(b.category)
  );
}
