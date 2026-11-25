"use client";

import { useCallback, useEffect, useState } from "react";
import type { components } from "@packages/api-client";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";

export type ReviewAdmin = components["schemas"]["ReviewAdmin"];
export type ReviewChanges = components["schemas"]["ReviewUpdate"];
export type ReviewTab = "pending" | "published";
export type PageField = "on_homepage" | "on_about";

/** The most published reviews each page may have (the API refuses more: PAGE_LIMITS in reviews.py). */
export const PAGE_LIMITS: Record<PageField, number> = { on_homepage: 6, on_about: 10 };
export const PAGE_LABELS: Record<PageField, string> = { on_homepage: "Homepage", on_about: "About page" };
const PAGES = Object.keys(PAGE_LIMITS) as PageField[];

// The API refreshes the Homepage and About page after each change to a published review
export function useReviewAdmin() {
  const { toast } = useToast();
  const [reviews, setReviews] = useState<ReviewAdmin[]>([]);
  const [tab, setTab] = useState<ReviewTab>("pending");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<ReviewAdmin | null>(null);
  const [deleting, setDeleting] = useState<ReviewAdmin | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Both tabs at once, so each tab can show its count
      const results = await Promise.all(
        (["pending", "published"] as const).map((status) =>
          client.GET("/api/v1/reviews/all", { params: { query: { status } } })
        )
      );
      const failed = results.find((r) => !r.data);
      setLoadError(failed ? apiErrorMessage(failed.error, "Could not load reviews.", failed.response) : null);
      setReviews(results.flatMap((r) => r.data?.data ?? []));
    } catch {
      setLoadError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const replace = (review: ReviewAdmin) => setReviews((prev) => prev.map((r) => (r.id === review.id ? review : r)));

  /** Runs one API call for a review; returns true if it worked. */
  async function run(
    review: ReviewAdmin,
    call: () => Promise<{ data?: { data: ReviewAdmin }; error?: unknown; response: Response }>,
    title: string,
    description: string
  ) {
    setBusyId(review.id);
    try {
      const { data, error, response } = await call();
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
      replace(data.data);
      toast({ title, description, variant: "success" });
      return true;
    } catch (e) {
      toast({ title: "Could not save", description: (e as Error).message, variant: "destructive" });
      return false;
    } finally {
      setBusyId(null);
    }
  }

  const path = (review: ReviewAdmin) => ({ params: { path: { review_id: review.id } } });

  const update = (review: ReviewAdmin, body: ReviewChanges, title = "Review saved") =>
    run(
      review,
      () => client.PATCH("/api/v1/reviews/{review_id}", { ...path(review), body }),
      title,
      review.status === "published"
        ? "The website shows the change straight away."
        : "It stays pending until you publish it."
    );

  const publish = (review: ReviewAdmin) =>
    run(
      review,
      () => client.POST("/api/v1/reviews/{review_id}/publish", path(review)),
      "Review published",
      "It now shows on the pages you ticked."
    );

  const unpublish = (review: ReviewAdmin) =>
    run(
      review,
      () => client.POST("/api/v1/reviews/{review_id}/unpublish", path(review)),
      "Review unpublished",
      "It's off the website and back in Pending."
    );

  async function saveEdit(body: ReviewChanges) {
    if (editing && (await update(editing, body))) setEditing(null);
  }

  async function remove() {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      const { error, response } = await client.DELETE("/api/v1/reviews/{review_id}", path(deleting));
      if (!response.ok) throw new Error(apiErrorMessage(error, "Please try again.", response));
      setReviews((prev) => prev.filter((r) => r.id !== deleting.id));
      setDeleting(null);
      toast({
        title: "Review deleted",
        description: deleting.status === "published" ? "It's removed from the website." : "It won't be published.",
        variant: "success",
      });
    } catch (e) {
      // e.g. no connection: say so, and turn the buttons back on
      const message = e instanceof TypeError ? "Could not reach the server. Please try again." : (e as Error).message;
      toast({ title: "Could not delete", description: message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  const count = (status: ReviewTab) => reviews.filter((r) => r.status === status).length;
  // Published reviews on each page, and which pages have no room left
  const shownOn = Object.fromEntries(
    PAGES.map((p) => [p, reviews.filter((r) => r.status === "published" && r[p]).length])
  ) as Record<PageField, number>;
  const full = Object.fromEntries(PAGES.map((p) => [p, shownOn[p] >= PAGE_LIMITS[p]])) as Record<PageField, boolean>;

  return {
    shownOn,
    full,
    shown: reviews.filter((r) => r.status === tab),
    count,
    tab,
    setTab,
    loading,
    loadError,
    load,
    busyId,
    update,
    publish,
    unpublish,
    editing,
    setEditing,
    saveEdit,
    deleting,
    setDeleting,
    remove,
  };
}
