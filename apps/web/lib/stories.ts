import { cache } from "react";
import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";

type StoryListItem = components["schemas"]["StoryListItem"];
type StoryDetail = components["schemas"]["StoryDetail"];

/** A live story, or { removed } for a story that was deleted. null means no such story. */
export type StoryLookup = { story: StoryDetail } | { removed: true } | null;

export interface StoryPage {
  stories: StoryListItem[];
  page: number;
  totalPages: number;
}

/** One page of published stories, featured first. Throws if the API can't be reached. */
export async function getStoryPage(page: number, pageSize = 9): Promise<StoryPage> {
  const { data, response } = await client.GET("/api/v1/stories", {
    params: { query: { page, page_size: pageSize } },
    ...cachedFor(["stories"]),
  });
  if (!data) throw new Error(`Could not load stories (HTTP ${response.status})`);
  return {
    stories: data.data,
    page: data.meta.page,
    totalPages: Math.max(1, Math.ceil(data.meta.total / data.meta.page_size)),
  };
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
