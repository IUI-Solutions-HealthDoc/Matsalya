import { cache } from "react";
import type { components } from "@packages/api-client";
import { client } from "@/lib/api";

export type TreatmentListItem = components["schemas"]["TreatmentListItem"];
export type TreatmentDetail = components["schemas"]["TreatmentDetail"];
export type TreatmentImageData = components["schemas"]["TreatmentImage"];
export type FaqItem = components["schemas"]["FAQItem"];

/** Cached for an hour; publishing (#11) will refresh pages early by these tags. */
function cachedFor(tags: string[]) {
  return { cache: "force-cache", next: { revalidate: 3600, tags } } as const;
}

export const getTreatments = cache(async (): Promise<TreatmentListItem[]> => {
  const { data, response } = await client.GET("/api/v1/treatments", cachedFor(["treatments"]));
  if (!data) throw new Error(`Could not load treatments (HTTP ${response.status})`);
  return data.data;
});

/** Returns null for unknown, draft or deleted treatments (API 404); throws on other errors. */
export const getTreatment = cache(async (slug: string): Promise<TreatmentDetail | null> => {
  const { data, response } = await client.GET("/api/v1/treatments/{slug}", {
    params: { path: { slug } },
    ...cachedFor([`treatment:${slug}`]),
  });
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
