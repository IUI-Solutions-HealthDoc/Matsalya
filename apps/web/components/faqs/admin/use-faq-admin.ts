"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { groupForTable, type FaqAdmin, type TreatmentOption } from "./types";
import { useFaqDelete } from "./use-faq-delete";
import { useFaqReorder } from "./use-faq-reorder";

export type StatusFilter = "all" | "published" | "draft";
const PAGE_SIZE = 100; // the API's maximum per request

/** Every FAQ, asking for the next 100 until all are loaded: reordering needs every FAQ on a page. */
async function loadAllFaqs() {
  const faqs: FaqAdmin[] = [];
  for (let page = 1; ; page++) {
    const res = await client.GET("/api/v1/faqs/all", { params: { query: { page, page_size: PAGE_SIZE } } });
    if (!res.data) return res; // the caller shows the error
    faqs.push(...res.data.data);
    if (faqs.length >= res.data.meta.total || res.data.data.length === 0) {
      return { ...res, data: { ...res.data, data: faqs } };
    }
  }
}

// The API refreshes the public pages after each change (app/services/revalidation.py)
export function useFaqAdmin() {
  const { toast } = useToast();
  const [faqs, setFaqs] = useState<FaqAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [treatments, setTreatments] = useState<TreatmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [shownOn, setShownOn] = useState("all"); // "all", "faqs", "second-opinion" or a treatment id
  const [editing, setEditing] = useState<FaqAdmin | "new" | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const reorder = useFaqReorder(faqs, setFaqs);
  const remove = useFaqDelete(upsert, (faqId) => {
    setFaqs((prev) => prev.filter((f) => f.id !== faqId));
    setTotal((n) => n - 1);
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [faqRes, treatmentRes] = await Promise.all([
        loadAllFaqs(),
        client.GET("/api/v1/treatments"),
      ]);
      setLoadError(faqRes.data ? null : apiErrorMessage(faqRes.error, "Could not load FAQs.", faqRes.response));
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
      const { data, error, response } = await client.POST("/api/v1/faqs/{faq_id}/publish", {
        params: { path: { faq_id: faq.id } },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
      upsert(data.data);
      toast({ title: "FAQ published", description: "Changes are saved and appear on the website straight away.", variant: "success" });
    } catch (e) {
      toast({ title: "Could not publish", description: (e as Error).message, variant: "destructive" });
    } finally {
      setPublishingId(null);
    }
  }

  const groups = groupForTable(
    faqs.filter((f) => status === "all" || f.status === status),
    treatments
  ).filter((g) => shownOn === "all" || g.page === shownOn);
  const categories = Array.from(new Set(faqs.map((f) => f.category))).sort();

  return {
    groups,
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
    remove,
  };
}
