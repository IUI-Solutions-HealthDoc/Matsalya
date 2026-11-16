import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";

type StoryListItem = components["schemas"]["StoryListItem"];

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
