import createClient from "openapi-fetch";
import type { paths } from "@packages/api-client";

// In the browser, use relative path "" so requests go through Next.js rewrite (same-origin with cookies).
// On the server (SSR), use full API_BASE_URL.
const API_BASE_URL =
  typeof window !== "undefined"
    ? ""
    : process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

let refreshPromise: Promise<boolean> | null = null;

/**
 * Single-flight lock for session refreshing to prevent parallel 401s from
 * triggering multiple rotation requests and causing token reuse detection conflicts.
 */
export async function refreshSessionOnce(): Promise<boolean> {
  // Session refresh is client-side only (relies on browser cookie jar and same-origin proxy)
  if (typeof window === "undefined") {
    return false;
  }

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Authenticated client-side fetch wrapper that transparently catches 401s,
 * attempts single-flight session refresh, and retries the request once.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const isRequestInstance =
    typeof Request !== "undefined" && input instanceof Request;
  const urlStr = isRequestInstance
    ? input.url
    : typeof input === "string"
    ? input
    : input.toString();

  const isAuthRoute =
    urlStr.includes("/auth/login") || urlStr.includes("/auth/refresh");

  let response: Response;

  if (isRequestInstance) {
    // When openapi-fetch passes a Request object, it already contains method, headers, and body.
    // Clone before fetch so that if a 401 occurs and a retry is needed, the body stream can be read again.
    const firstReq = input.clone();
    // Preserve Next.js cache metadata if present on the input Request
    const inputExt = input as unknown as { next?: unknown; cache?: RequestCache };
    const firstReqExt = firstReq as unknown as { next?: unknown; cache?: RequestCache };
    if ("next" in input) {
      firstReqExt.next = inputExt.next;
    }
    if ("cache" in input && !firstReqExt.cache) {
      firstReqExt.cache = inputExt.cache;
    }

    response = await fetch(firstReq);

    if (response.status === 401 && !isAuthRoute) {
      const refreshed = await refreshSessionOnce();
      if (refreshed) {
        const retryReq = input.clone();
        const retryReqExt = retryReq as unknown as { next?: unknown; cache?: RequestCache };
        if ("next" in input) {
          retryReqExt.next = inputExt.next;
        }
        if ("cache" in input && !retryReqExt.cache) {
          retryReqExt.cache = inputExt.cache;
        }
        response = await fetch(retryReq);
      }
    }
  } else {
    const requestInit: RequestInit = {
      ...init,
      credentials: "include",
    };

    response = await fetch(input, requestInit);

    if (response.status === 401 && !isAuthRoute) {
      const refreshed = await refreshSessionOnce();
      if (refreshed) {
        response = await fetch(input, requestInit);
      }
    }
  }

  return response;
}

/**
 * Type-safe API Client for FastAPI backend.
 * Uses authFetch in the browser for transparent 401 session recovery.
 * Uses native fetch on the server (SSR/ISR) so Next.js caching directives and tags are preserved.
 */
export const client = createClient<paths>({
  baseUrl: API_BASE_URL,
  credentials: "include",
  fetch:
    typeof window !== "undefined"
      ? (req: Request) => authFetch(req)
      : fetch,
});

/**
 * Fetch wrapper for Server Components with Next.js ISR tag caching
 */
export async function serverFetch<T>(
  endpoint: string,
  tags: string[] = [],
  revalidate: number = 3600
): Promise<T> {
  const serverBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const res = await fetch(`${serverBase}/api/v1${endpoint}`, {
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
