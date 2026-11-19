import type { components } from "@packages/api-client";
import { client } from "@/lib/api";
import { cachedFor } from "@/lib/cache";

export type ReviewItem = components["schemas"]["ReviewItem"];
export type ReviewPage = "home" | "about";

/**
 * Published reviews the admin ticked for this page, newest first (the API limits how many).
 * The API refreshes "reviews" whenever a published review changes. A failed load shows no reviews
 * rather than breaking the whole page.
 */
export async function getReviews(page: ReviewPage): Promise<ReviewItem[]> {
  const { data } = await client
    .GET("/api/v1/reviews", { params: { query: { page } }, ...cachedFor(["reviews"]) })
    .catch(() => ({ data: undefined }));
  return data?.data ?? [];
}
