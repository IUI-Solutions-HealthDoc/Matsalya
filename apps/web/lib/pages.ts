import { cache } from "react";
import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";

export type PageData = components["schemas"]["PageRead"];

/** A published static page. Returns null if it's unpublished or missing (API 404); throws on other errors. */
export const getPage = cache(async (slug: string): Promise<PageData | null> => {
  const { data, response } = await client.GET("/api/v1/pages/{slug}", {
    params: { path: { slug } },
    ...cachedFor(["pages", `page:${slug}`]),
  });
  if (response.status === 404) return null;
  if (!data) throw new Error(`Could not load page "${slug}" (HTTP ${response.status})`);
  return data.data;
});
