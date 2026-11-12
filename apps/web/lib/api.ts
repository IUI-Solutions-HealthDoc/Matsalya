import createClient from "openapi-fetch";
import type { paths } from "@packages/api-client";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * Type-safe API Client for FastAPI backend
 */
export const client = createClient<paths>({
  baseUrl: API_BASE_URL, // generated paths already start with /api/v1
  credentials: "include",
});

/**
 * Fetch wrapper for Server Components with Next.js ISR tag caching
 */
export async function serverFetch<T>(
  endpoint: string,
  tags: string[] = [],
  revalidate: number = 3600
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}/api/v1${endpoint}`, {
    cache: "force-cache",
    next: {
      revalidate,
      tags,
    },
  });

  if (!res.ok) {
    throw new Error(`API fetch error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  return json.data ?? json;
}

