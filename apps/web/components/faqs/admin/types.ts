import type { components } from "@packages/api-client";

export type FaqAdmin = components["schemas"]["FAQAdmin"];
export type Page = string | null; // a treatment id, or null for the FAQs page

export interface TreatmentOption {
  id: string;
  title: string;
}

/** Same rule as the API: lowercase words joined by hyphens, e.g. "costs-and-payment". */
export const CATEGORY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Offered in the editor's dropdown; admins can still add their own. */
export const SUGGESTED_CATEGORIES = [
  "general",
  "first-visit",
  "treatments",
  "process",
  "success-and-risks",
  "costs-and-payment",
  "wellbeing",
  "legal-and-privacy",
];

/** Name of a page, for the table, the filter and the editor. */
export function shownOnLabel(page: Page, treatments: TreatmentOption[]) {
  if (!page) return "FAQs page";
  // The public treatments list leaves out drafts, so a draft treatment has no title here
  return treatments.find((t) => t.id === page)?.title ?? "Unpublished treatment";
}

/** One FAQ on one page, at its position there. An FAQ on three pages gives three rows. */
export interface FaqRow {
  faq: FaqAdmin;
  page: Page;
  order: number;
}

/** FAQs can only be reordered within a group: one page and one category. */
export interface FaqGroup {
  key: string;
  page: Page;
  shownOn: string;
  category: string;
  rows: FaqRow[]; // in their saved order
}

/** Table groups: the FAQs page first, then treatments A–Z, then categories A–Z. */
export function groupForTable(faqs: FaqAdmin[], treatments: TreatmentOption[]): FaqGroup[] {
  const groups = new Map<string, FaqGroup>();
  for (const faq of faqs) {
    for (const { treatment_id: page, order } of faq.placements) {
      const key = `${page ?? "faqs-page"}:${faq.category}`;
      const group = groups.get(key) ?? {
        key,
        page,
        shownOn: shownOnLabel(page, treatments),
        category: faq.category,
        rows: [],
      };
      group.rows.push({ faq, page, order });
      groups.set(key, group);
    }
  }
  for (const group of groups.values()) group.rows.sort((a, b) => a.order - b.order);
  return Array.from(groups.values()).sort(
    (a, b) =>
      Number(b.page === null) - Number(a.page === null) ||
      a.shownOn.localeCompare(b.shownOn) ||
      a.category.localeCompare(b.category)
  );
}
