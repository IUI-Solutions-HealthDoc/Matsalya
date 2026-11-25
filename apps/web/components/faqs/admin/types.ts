import type { components } from "@packages/api-client";
import { sortCategories } from "@/components/faqs/categories";

export type FaqAdmin = components["schemas"]["FAQAdmin"];
export type Page = string; // a treatment id, or "faqs" / "second-opinion"
type Placement = FaqAdmin["placements"][number];

/** The pages that aren't treatments, in the order they're listed. */
export const NAMED_PAGES: Page[] = ["faqs", "second-opinion"];
const NAMED_LABELS: Record<string, string> = { faqs: "FAQs page", "second-opinion": "Second Opinion page" };

export const isTreatmentPage = (page: Page) => !NAMED_PAGES.includes(page);
/** Only the FAQs page groups questions by category (its topic tabs); other pages show one list. */
export const byTopic = (page: Page) => page === "faqs";
export const pageOf = (p: Placement): Page => p.treatment_id ?? p.page;

/** The API fields for these ticked pages (create and edit). */
export function pagesBody(pages: Page[]) {
  return {
    on_faqs_page: pages.includes("faqs"),
    on_second_opinion_page: pages.includes("second-opinion"),
    treatment_ids: pages.filter(isTreatmentPage),
  };
}

/** Which page a reorder is for, as the API expects it. */
export function reorderTarget(page: Page) {
  // The API reads `page` only when there's no treatment_id
  return isTreatmentPage(page)
    ? { treatment_id: page, page: "faqs" as const }
    : { treatment_id: null, page: page as "faqs" | "second-opinion" };
}

export interface TreatmentOption {
  id: string;
  title: string;
}

/** Same rule as the API: lowercase words joined by hyphens, e.g. "costs-and-payment". */
export const CATEGORY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Name of a page, for the table, the filter and the editor. */
export function shownOnLabel(page: Page, treatments: TreatmentOption[]) {
  if (NAMED_LABELS[page]) return NAMED_LABELS[page];
  // The public treatments list leaves out drafts, so a draft treatment has no title here
  return treatments.find((t) => t.id === page)?.title ?? "Unpublished treatment";
}

/** One FAQ on one page, at its position there. An FAQ on three pages gives three rows. */
export interface FaqRow {
  faq: FaqAdmin;
  page: Page;
  order: number;
}

/** FAQs can only be reordered within a group: one page (and on the FAQs page, one category). */
export interface FaqGroup {
  key: string;
  page: Page;
  shownOn: string;
  category: string | null; // null: the whole page is one list
  rows: FaqRow[]; // in their saved order
}

/** Table groups: the FAQs page by topic, then the Second Opinion page, then treatments A–Z. */
export function groupForTable(faqs: FaqAdmin[], treatments: TreatmentOption[]): FaqGroup[] {
  const groups = new Map<string, FaqGroup>();
  for (const faq of faqs) {
    for (const placement of faq.placements) {
      const page = pageOf(placement);
      const { order } = placement;
      const category = byTopic(page) ? faq.category : null;
      const key = `${page}:${category ?? ""}`;
      const group = groups.get(key) ?? {
        key,
        page,
        shownOn: shownOnLabel(page, treatments),
        category,
        rows: [],
      };
      group.rows.push({ faq, page, order });
      groups.set(key, group);
    }
  }
  for (const group of groups.values()) group.rows.sort((a, b) => a.order - b.order);
  const categoryOrder = sortCategories(faqs.map((f) => f.category));
  const rank = (page: Page) => (isTreatmentPage(page) ? NAMED_PAGES.length : NAMED_PAGES.indexOf(page));
  return Array.from(groups.values()).sort(
    (a, b) =>
      rank(a.page) - rank(b.page) ||
      a.shownOn.localeCompare(b.shownOn) ||
      categoryOrder.indexOf(a.category ?? "") - categoryOrder.indexOf(b.category ?? "")
  );
}
