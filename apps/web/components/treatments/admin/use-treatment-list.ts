"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import type { TreatmentAdminListItem } from "./treatment-form";
import { moveWithinSection, toSections } from "./treatment-sections";

/**
 * Loads the treatments, shown in sections by group (For women, For men, Advanced), and reorders
 * them within a section or deletes them. The API refreshes the website.
 */
export function useTreatmentList() {
  const { toast } = useToast();
  const [treatments, setTreatments] = useState<TreatmentAdminListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TreatmentAdminListItem | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error, response } = await client.GET("/api/v1/treatments/admin");
      setLoadError(data ? null : apiErrorMessage(error, "Could not load treatments.", response));
      setTreatments(data?.data ?? []);
    } catch {
      setLoadError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sections = toSections(treatments);

  /** Moves a treatment within its group's section, then saves the whole order. */
  async function move(sectionKey: string, index: number, to: number) {
    const before = treatments;
    const next = moveWithinSection(sections, sectionKey, index, to);
    setTreatments(next); // show the new order straight away; put it back if saving fails
    setBusy(true);
    try {
      const { data, error, response } = await client.POST("/api/v1/treatments/reorder", {
        body: { ids: next.map((t) => t.id) },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
      setTreatments(data.data);
    } catch (e) {
      setTreatments(before);
      toast({ title: "Could not save the new order", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      const { response, error } = await client.DELETE("/api/v1/treatments/{treatment_id}", {
        params: { path: { treatment_id: deleting.id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Please try again.", response));
      setTreatments((prev) => prev.filter((t) => t.id !== deleting.id));
      setDeleting(null);
      toast({ title: "Treatment deleted", variant: "success" });
    } catch (e) {
      toast({ title: "Could not delete", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  return { treatments, sections, loading, loadError, load, move, busy, deleting, setDeleting, confirmDelete };
}
