"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import {
  changedFields,
  initialValues,
  toBody,
  validate,
  validateForPublish,
  type PageFormErrors,
  type PageFormValues,
} from "./page-form";
import type { PageAdmin } from "./types";

/** Loads one page and saves or publishes it. Pages can't be created or deleted. */
export function usePageEditor(pageId: string) {
  const { toast } = useToast();
  const [page, setPage] = useState<PageAdmin | null>(null);
  const [values, setValues] = useState<PageFormValues>(() => initialValues(null));
  const [saved, setSaved] = useState<PageFormValues>(() => initialValues(null));
  const [errors, setErrors] = useState<PageFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"saving" | "publishing" | null>(null);

  const apply = useCallback((p: PageAdmin) => {
    setPage(p);
    setValues(initialValues(p));
    setSaved(initialValues(p));
  }, []);

  useEffect(() => {
    client
      .GET("/api/v1/pages/admin/{page_id}", { params: { path: { page_id: pageId } } })
      .then(({ data, error }) => {
        if (data) apply(data.data);
        else setFormError(apiErrorMessage(error, "Could not load this page."));
      })
      .catch(() => setFormError("Could not reach the server. Please try again."))
      .finally(() => setLoading(false));
  }, [pageId, apply]);

  const isLegal = page?.is_legal ?? false;
  const changes = changedFields(toBody(values, isLegal), toBody(saved, isLegal));
  const dirty = Object.keys(changes).length > 0;

  // Warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function setField<K extends keyof PageFormValues>(name: K, value: PageFormValues[K]) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined })); // clear that field's error while typing
  }

  /** Saves any changes. Returns the saved page, or null if it couldn't be saved. */
  async function save(): Promise<PageAdmin | null> {
    if (!page) return null;
    if (!dirty) return page;
    setFormError(null);
    try {
      const { data, error } = await client.PATCH("/api/v1/pages/{page_id}", {
        params: { path: { page_id: page.id } },
        body: { ...changes, lock_version: page.lock_version },
      });
      if (!data) {
        setFormError(apiErrorMessage(error, "Could not save the page. Please try again."));
        return null;
      }
      apply(data.data);
      return data.data;
    } catch {
      setFormError("Could not reach the server. Please try again.");
      return null;
    }
  }

  async function saveDraft() {
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy("saving");
    const current = await save();
    setBusy(null);
    if (current) toast({ title: "Page saved", variant: "success" });
  }

  async function publish() {
    const found = validateForPublish(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy("publishing");
    try {
      const current = await save(); // publish exactly what's on screen
      if (!current) return;
      const { data, error } = await client.POST("/api/v1/pages/{page_id}/publish", {
        params: { path: { page_id: current.id } },
        body: { lock_version: current.lock_version },
      });
      if (!data) {
        setFormError(apiErrorMessage(error, "Could not publish the page. Please try again."));
        return;
      }
      apply(data.data);
      toast({ title: "Page published", description: "The website now shows this version.", variant: "success" });
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return { page, values, errors, formError, loading, busy, dirty, setField, saveDraft, publish };
}
