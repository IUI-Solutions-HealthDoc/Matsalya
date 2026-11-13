import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";

export type FaqItem = components["schemas"]["FAQItem"];

/** Published FAQs not linked to a treatment, sorted by category, then order. */
export async function getGlobalFaqs(): Promise<FaqItem[]> {
  const { data, response } = await client.GET("/api/v1/faqs", cachedFor(["faqs"]));
  if (!data) throw new Error(`Could not load FAQs (HTTP ${response.status})`);
  return data.data;
}
