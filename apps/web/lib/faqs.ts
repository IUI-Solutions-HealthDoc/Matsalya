import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";

export type FaqItem = components["schemas"]["FAQItem"];

/** Published FAQs ticked for the Second Opinion page, in their order there. */
export async function getSecondOpinionFaqs(): Promise<FaqItem[]> {
  const { data, response } = await client.GET("/api/v1/faqs", {
    params: { query: { page: "second-opinion" } },
    ...cachedFor(["faqs", "page:second-opinion"]), // the API refreshes "faqs" after any FAQ change
  });
  if (!data) throw new Error(`Could not load FAQs (HTTP ${response.status})`);
  return data.data;
}

/** Published FAQs ticked for the FAQs page, sorted by category, then order. */
export async function getGlobalFaqs(): Promise<FaqItem[]> {
  const { data, response } = await client.GET("/api/v1/faqs", cachedFor(["faqs"]));
  if (!data) throw new Error(`Could not load FAQs (HTTP ${response.status})`);
  return data.data;
}
