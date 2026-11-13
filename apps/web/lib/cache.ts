import { connection } from "next/server";

/** Fetch options: keep the response for an hour. Publishing (foundation item 11) refreshes it early by these tags. */
export function cachedFor(tags: string[], revalidate = 3600) {
  return {
    cache: "force-cache",
    next: { revalidate, tags },
    // Plain fetch for these public reads: the client's authFetch copies the request, which drops `next`
    fetch: (request: Request) => fetch(request),
  } as const;
}

/**
 * Waits for a page's data. If loading fails, the page is built when someone visits instead of
 * during `next build`, so a deploy doesn't stop while the API is down. The visitor then sees
 * the route's error.tsx.
 */
export async function loadOrDefer<T>(load: Promise<T>): Promise<T> {
  try {
    return await load;
  } catch (error) {
    await connection(); // during a build, this marks the page "build on visit" and stops here
    throw error;
  }
}
