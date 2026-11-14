"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { groupForTable, type FaqAdmin, type TreatmentOption } from "./types";
import { useFaqReorder } from "./use-faq-reorder";

export type StatusFilter = "all" | "published" | "draft";
const PAGE_SIZE = 100; // the API's maximum; one page is plenty for FAQs

// The API refreshes the public pages after each change (app/services/revalidation.py)
export function useFaqAdmin() {
  const { toast } = useToast();
  const [faqs, setFaqs] = useState<FaqAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [treatments, setTreatments] = useState<TreatmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [shownOn, setShownOn] = useState("all"); // "all", "global" or a treatment id
  const [editing, setEditing] = useState<FaqAdmin | "new" | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<FaqAdmin | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const reorder = useFaqReorder(faqs, setFaqs);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [faqRes, treatmentRes] = await Promise.all([
        client.GET("/api/v1/faqs/all", { params: { query: { page_size: PAGE_SIZE } } }),
        client.GET("/api/v1/treatments"),
      ]);
      setLoadError(faqRes.data ? null : apiErrorMessage(faqRes.error, "Could not load FAQs."));
      setFaqs(faqRes.data?.data ?? []);
      setTotal(faqRes.data?.meta.total ?? 0);
      setTreatments(treatmentRes.data?.data.map(({ id, title }) => ({ id, title })) ?? []);
    } catch {
      setLoadError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Puts a new or updated FAQ into the list without reloading everything. */
  function upsert(faq: FaqAdmin) {
    setFaqs((prev) =>
      prev.some((f) => f.id === faq.id) ? prev.map((f) => (f.id === faq.id ? faq : f)) : [faq, ...prev]
    );
  }

  function saved(faq: FaqAdmin) {
    if (editing === "new") setTotal((n) => n + 1);
    upsert(faq);
    setEditing(null);
    toast({ title: "FAQ saved", variant: "success" });
  }

  async function publish(faq: FaqAdmin) {
    setPublishingId(faq.id);
    try {
      const { data, error } = await client.POST("/api/v1/faqs/{faq_id}/publish", {
        params: { path: { faq_id: faq.id } },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Please try again."));
      upsert(data.data);
      toast({ title: "FAQ published", description: "Changes are saved and appear on the website straight away.", variant: "success" });
    } catch (e) {
      toast({ title: "Could not publish", description: (e as Error).message, variant: "destructive" });
    } finally {
      setPublishingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      const { response, error } = await client.DELETE("/api/v1/faqs/{faq_id}", {
        params: { path: { faq_id: deleting.id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Please try again."));
      setFaqs((prev) => prev.filter((f) => f.id !== deleting.id));
      setTotal((n) => n - 1);
      setDeleting(null);
      toast({ title: "FAQ deleted", variant: "success" });
    } catch (e) {
      toast({ title: "Could not delete", description: (e as Error).message, variant: "destructive" });
    } finally {
      setIsDeleting(false);
    }
  }

  const visible = faqs.filter(
    (f) =>
      (status === "all" || f.status === status) &&
      (shownOn === "all" || (shownOn === "global" ? !f.treatment_id : f.treatment_id === shownOn))
  );
  const categories = Array.from(new Set(faqs.map((f) => f.category))).sort();

  return {
    groups: groupForTable(visible, treatments),
    // Drafts are part of the order too, so reorder only when every FAQ is shown
    canReorder: status === "all",
    move: reorder.move,
    reordering: reorder.saving,
    announcement: reorder.announcement,
    total,
    loadedCount: faqs.length,
    treatments,
    categories,
    loading,
    loadError,
    load,
    status,
    setStatus,
    shownOn,
    setShownOn,
    editing,
    setEditing,
    saved,
    publish,
    publishingId,
    deleting,
    setDeleting,
    isDeleting,
    confirmDelete,
  };
}
