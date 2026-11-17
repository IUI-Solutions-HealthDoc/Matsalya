import { cookies } from "next/headers";
import type { Metadata } from "next";

/**
 * Draft preview pages (spec §9.4): separate, never-cached pages that read the admin API with
 * the admin's login cookie. Public endpoints and their cache never see drafts.
 */
export const PREVIEW_METADATA: Metadata = { title: "Preview", robots: { index: false, follow: false } };

/** Fetch options that send the admin's login to the admin API, or null when not logged in. */
export async function adminRequest() {
  const token = (await cookies()).get("access_token")?.value;
  if (!token) return null;
  return { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" } as const;
}

/** The bar above a preview: whether what's shown is already live. */
export function previewLabel(item: { status: string; has_pending_changes: boolean }): string {
  return item.status === "published" && !item.has_pending_changes
    ? "Preview: this is the live version."
    : "Preview: not published yet.";
}
