"use client";

import { useCallback, useEffect, useState } from "react";
import type { components } from "@packages/api-client";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";

export type ReviewAdmin = components["schemas"]["ReviewAdmin"];
export type ReviewChanges = components["schemas"]["ReviewUpdate"];
export type ReviewTab = "pending" | "published";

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
  async function run(review: ReviewAdmin, call: () => Promise<{ data?: { data: ReviewAdmin }; error?: unknown; response: Response }>, done: string) {
    setBusyId(review.id);
    try {
      const { data, error, response } = await call();
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
      replace(data.data);
      toast({ title: done, variant: "success" });
      return true;
    } catch (e) {
      toast({ title: "Could not save", description: (e as Error).message, variant: "destructive" });
      return false;
    } finally {
      setBusyId(null);
    }
  }

  const path = (review: ReviewAdmin) => ({ params: { path: { review_id: review.id } } });

  const update = (review: ReviewAdmin, body: ReviewChanges, done = "Review saved") =>
    run(review, () => client.PATCH("/api/v1/reviews/{review_id}", { ...path(review), body }), done);

  const publish = (review: ReviewAdmin) =>
    run(review, () => client.POST("/api/v1/reviews/{review_id}/publish", path(review)), "Review published");

  const unpublish = (review: ReviewAdmin) =>
    run(review, () => client.POST("/api/v1/reviews/{review_id}/unpublish", path(review)), "Review moved back to pending");

  async function saveEdit(body: ReviewChanges) {
    if (editing && (await update(editing, body))) setEditing(null);
  }

  async function remove() {
    if (!deleting) return;
    setBusyId(deleting.id);
    const { error, response } = await client.DELETE("/api/v1/reviews/{review_id}", path(deleting));
    setBusyId(null);
    if (!response.ok) {
      toast({ title: "Could not delete", description: apiErrorMessage(error, "Please try again.", response), variant: "destructive" });
      return;
    }
    setReviews((prev) => prev.filter((r) => r.id !== deleting.id));
    setDeleting(null);
    toast({ title: "Review deleted", variant: "success" });
  }

  const count = (status: ReviewTab) => reviews.filter((r) => r.status === status).length;

  return {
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
