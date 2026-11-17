import { cache } from "react";
import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";
import type { FaqItem } from "@/lib/faqs";

export type TreatmentListItem = components["schemas"]["TreatmentListItem"];
export type TreatmentDetail = components["schemas"]["TreatmentDetail"];
export type TreatmentImageData = components["schemas"]["TreatmentImage"];
export type { FaqItem };
export { cachedFor };

export const getTreatments = cache(async (): Promise<TreatmentListItem[]> => {
  const { data, response } = await client.GET("/api/v1/treatments", cachedFor(["treatments"]));
  if (!data) throw new Error(`Could not load treatments (HTTP ${response.status})`);
  return data.data;
});

/**
 * Returns null for unknown or draft treatments (404) and "removed" for deleted ones (410); throws
 * on other errors. An old address follows the API's redirect, so the treatment's slug may differ.
 */
export const getTreatment = cache(async (slug: string): Promise<TreatmentDetail | "removed" | null> => {
  const { data, response } = await client.GET("/api/v1/treatments/{slug}", {
    params: { path: { slug } },
    ...cachedFor([`treatment:${slug}`]),
  });
  if (response.status === 410) return "removed";
  if (response.status === 404) return null;
  if (!data) throw new Error(`Could not load treatment "${slug}" (HTTP ${response.status})`);
  return data.data;
});

export const getTreatmentFaqs = cache(async (slug: string): Promise<FaqItem[]> => {
  const { data, response } = await client.GET("/api/v1/faqs", {
    params: { query: { treatment: slug } },
    ...cachedFor(["faqs", `treatment:${slug}`]),
  });
  if (!data) throw new Error(`Could not load FAQs for "${slug}" (HTTP ${response.status})`);
  return data.data;
});
