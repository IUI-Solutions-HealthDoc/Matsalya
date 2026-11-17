import { cache } from "react";
import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";

export type SiteStat = components["schemas"]["SiteStatItem"];

/** Published, verified stats in their set order. One API call per page, however many use it. */
export const getStats = cache(async (): Promise<SiteStat[]> => {
  const { data, response } = await client.GET("/api/v1/stats", cachedFor(["stats", "home"]));
  if (!data) throw new Error(`Could not load stats (HTTP ${response.status})`);
  return data.data;
});
