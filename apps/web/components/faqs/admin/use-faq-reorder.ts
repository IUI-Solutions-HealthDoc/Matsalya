"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { byTopic, pageOf, reorderTarget, type FaqAdmin, type FaqRow } from "./types";

/** Moves an FAQ within its group (one page; on the FAQs page, one category) and saves the new order. */
export function useFaqReorder(faqs: FaqAdmin[], setFaqs: Dispatch<SetStateAction<FaqAdmin[]>>) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [announcement, setAnnouncement] = useState(""); // read out by screen readers

  async function move(row: FaqRow, toIndex: number) {
    const { page } = row;
    const group = faqs
      .filter((f) => !byTopic(page) || f.category === row.faq.category)
      .flatMap((f) => f.placements.filter((p) => pageOf(p) === page).map((p) => ({ id: f.id, order: p.order })))
      .sort((a, b) => a.order - b.order);
    const ids = group.map((f) => f.id);
    const fromIndex = ids.indexOf(row.faq.id);
    if (saving || toIndex < 0 || toIndex >= ids.length || toIndex === fromIndex) return;

    ids.splice(toIndex, 0, ...ids.splice(fromIndex, 1)); // take the FAQ out, put it in its new place
    const before = faqs;
    // Show the new order straight away; put it back if saving fails
    setFaqs((prev) =>
      prev.map((f) =>
        ids.includes(f.id)
          ? {
              ...f,
              placements: f.placements.map((p) =>
                pageOf(p) === page ? { ...p, order: ids.indexOf(f.id) } : p
              ),
            }
          : f
      )
    );
    setAnnouncement(`Moved to position ${toIndex + 1} of ${ids.length}`);
    setSaving(true);
    try {
      const { data, error, response } = await client.POST("/api/v1/faqs/reorder", {
        body: { ...reorderTarget(page), ids },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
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
