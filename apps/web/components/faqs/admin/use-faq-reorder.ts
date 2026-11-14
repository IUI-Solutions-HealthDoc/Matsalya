"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { groupKey, type FaqAdmin } from "./types";

/** Moves an FAQ within its group (same category and "Shown on") and saves the new order. */
export function useFaqReorder(faqs: FaqAdmin[], setFaqs: Dispatch<SetStateAction<FaqAdmin[]>>) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [announcement, setAnnouncement] = useState(""); // read out by screen readers

  async function move(faqId: string, toIndex: number) {
    const faq = faqs.find((f) => f.id === faqId);
    if (!faq || saving) return;
    const group = faqs.filter((f) => groupKey(f) === groupKey(faq)).sort((a, b) => a.order - b.order);
    const fromIndex = group.findIndex((f) => f.id === faqId);
    if (toIndex < 0 || toIndex >= group.length || toIndex === fromIndex) return;

    const ids = group.map((f) => f.id);
    ids.splice(toIndex, 0, ...ids.splice(fromIndex, 1)); // take the FAQ out, put it in its new place
    const before = faqs;
    // Show the new order straight away; put it back if saving fails
    setFaqs((prev) => prev.map((f) => (ids.includes(f.id) ? { ...f, order: ids.indexOf(f.id) } : f)));
    setAnnouncement(`Moved to position ${toIndex + 1} of ${group.length}`);
    setSaving(true);
    try {
      const { data, error } = await client.POST("/api/v1/faqs/reorder", { body: { ids } });
      if (!data) throw new Error(apiErrorMessage(error, "Please try again."));
    } catch (e) {
      setFaqs(before);
      setAnnouncement("The order could not be saved");
      toast({ title: "Could not save the new order", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return { move, saving, announcement };
}
