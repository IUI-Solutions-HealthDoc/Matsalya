/**
 * Public Server Component cache configuration.
 * Explicitly passes native `fetch` to bypass authFetch request-cloning,
 * ensuring Next.js ISR tags and revalidation are preserved without losing metadata.
 */
export function cachedFor(tags: string[], revalidate = 3600) {
  return {
    cache: "force-cache" as const,
    next: { revalidate, tags },
    fetch,
  };
}
