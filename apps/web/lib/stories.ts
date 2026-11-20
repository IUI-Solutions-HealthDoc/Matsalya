import { cache } from "react";
import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";

type StoryListItem = components["schemas"]["StoryListItem"];
type StoryDetail = components["schemas"]["StoryDetail"];
export type StoryTreatment = components["schemas"]["StoryTreatmentLink"];

/** A live story, or { removed } for a story that was deleted. null means no such story. */
export type StoryLookup = { story: StoryDetail } | { removed: true } | null;

export interface StoryPage {
  stories: StoryListItem[];
  page: number;
  totalPages: number;
  /** Live treatments that have stories: the filter choices. */
  treatments: StoryTreatment[];
}

/**
 * One page of published stories, featured first, optionally only one treatment's.
 * Throws if the API can't be reached.
 */
export async function getStoryPage(
  page: number,
  { treatment, pageSize = 9 }: { treatment?: string; pageSize?: number } = {}
): Promise<StoryPage> {
  const { data, response } = await client.GET("/api/v1/stories", {
    params: { query: { page, page_size: pageSize, treatment } },
    ...cachedFor(["stories"]),
  });
  if (!data) throw new Error(`Could not load stories (HTTP ${response.status})`);
  return {
    stories: data.data,
    page: data.meta.page,
    totalPages: Math.max(1, Math.ceil(data.meta.total / data.meta.page_size)),
    treatments: data.treatments,
  };
}

/** The short name for a badge or filter: "IVF (In Vitro Fertilisation)" becomes "IVF". */
export function shortTreatmentName(title: string): string {
  return title.replace(/\s*\(.*\)\s*$/, "").trim() || title;
}

/**
 * One live story by its address. A renamed story's old address gives the story under its new
 * slug (the API answers 307 and fetch follows it). Throws if the API can't be reached.
 */
export const getStory = cache(async (slug: string): Promise<StoryLookup> => {
  const { data, response } = await client.GET("/api/v1/stories/{slug}", {
    params: { path: { slug } },
    ...cachedFor(["stories"]),
  });
  if (data) return { story: data.data };
  if (response.status === 410) return { removed: true };
  if (response.status === 404) return null;
  throw new Error(`Could not load the story (HTTP ${response.status})`);
});
