"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import type { FaqAdmin, FaqRow, Page } from "./types";

const LIVE_NOTE = "Changes are saved and appear on the website straight away.";

/** Takes an FAQ off some of its pages, or deletes it from all of them. */
export function useFaqDelete(onUpdated: (faq: FaqAdmin) => void, onDeleted: (faqId: string) => void) {
  const { toast } = useToast();
  const [deleting, setDeleting] = useState<FaqRow | null>(null); // the row whose 🗑 was clicked
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    try {
      toast({ title: await action(), description: LIVE_NOTE, variant: "success" });
      setDeleting(null);
    } catch (e) {
      toast({ title: "Could not remove the FAQ", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  const deleteEverywhere = () =>
    run(async () => {
      const faq = deleting!.faq;
      const { response, error } = await client.DELETE("/api/v1/faqs/{faq_id}", { params: { path: { faq_id: faq.id } } });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Please try again.", response));
      onDeleted(faq.id);
      return "FAQ deleted";
    });

  const removeFromPages = (pages: Page[]) =>
    run(async () => {
      const faq = deleting!.faq;
      const keep = faq.placements.map((p) => p.treatment_id).filter((p) => !pages.includes(p));
      const { data, error, response } = await client.PATCH("/api/v1/faqs/{faq_id}", {
        params: { path: { faq_id: faq.id } },
        body: { on_faqs_page: keep.includes(null), treatment_ids: keep.filter((p): p is string => p !== null) },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
      onUpdated(data.data);
      return `Removed from ${pages.length} page${pages.length === 1 ? "" : "s"}`;
    });

  return { deleting, setDeleting, busy, deleteEverywhere, removeFromPages };
}
