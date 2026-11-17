"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { slugify } from "@/components/stories/admin/story-form";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import {
  changedFields,
  initialValues,
  toBody,
  validate,
  type TreatmentAdmin,
  type TreatmentFormErrors,
  type TreatmentFormValues,
} from "./treatment-form";

const OFFLINE = "Could not reach the server. Please try again.";

/** Loads one treatment (or starts a new one) and saves, publishes or deletes it. Mirrors the story editor. */
export function useTreatmentEditor(treatmentId: string | null) {
  const router = useRouter();
  const { toast } = useToast();
  const [treatment, setTreatment] = useState<TreatmentAdmin | null>(null);
  const [values, setValues] = useState<TreatmentFormValues>(() => initialValues(null));
  const [saved, setSaved] = useState(() => toBody(initialValues(null)));
  const [slugEdited, setSlugEdited] = useState(treatmentId !== null); // keep an existing address
  const [errors, setErrors] = useState<TreatmentFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(treatmentId !== null);
  const [busy, setBusy] = useState<"saving" | "publishing" | "deleting" | null>(null);

  const apply = useCallback((t: TreatmentAdmin) => {
    setTreatment(t);
    setValues(initialValues(t));
    setSaved(toBody(initialValues(t)));
  }, []);

  useEffect(() => {
    if (!treatmentId) return;
    client
      .GET("/api/v1/treatments/admin/{treatment_id}", { params: { path: { treatment_id: treatmentId } } })
      .then(({ data, error, response }) => {
        if (data) apply(data.data);
        else setFormError(apiErrorMessage(error, "Could not load this treatment.", response));
      })
      .catch(() => setFormError(OFFLINE))
      .finally(() => setLoading(false));
  }, [treatmentId, apply]);

  const dirty = JSON.stringify(toBody(values)) !== JSON.stringify(saved);

  // Warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function setField<K extends keyof TreatmentFormValues>(name: K, value: TreatmentFormValues[K]) {
    setValues((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "title" && !slugEdited) next.slug = slugify(String(value));
      return next;
    });
    if (name === "slug") setSlugEdited(true);
    setErrors((prev) => ({ ...prev, [name]: undefined })); // clear that field's error while typing
  }

  /** Saves the form. Returns the saved treatment, or null if it couldn't be saved. */
  async function save(): Promise<TreatmentAdmin | null> {
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return null;
    if (treatment && !dirty) return treatment;

    setFormError(null);
    const body = toBody(values);
    const { data, error, response } = treatment
      ? await client.PATCH("/api/v1/treatments/{treatment_id}", {
          params: { path: { treatment_id: treatment.id } },
          body: { ...changedFields(body, saved), lock_version: treatment.lock_version },
        })
      : await client.POST("/api/v1/treatments", { body });
    if (!data) {
      setFormError(apiErrorMessage(error, "Could not save the treatment. Please try again.", response));
      return null;
    }
    apply(data.data);
    return data.data;
  }

  /** Runs one action, then (for a new treatment) opens its own address so a reload keeps editing it. */
  async function run(kind: "saving" | "publishing", action: () => Promise<TreatmentAdmin | null>) {
    const wasNew = !treatment;
    setBusy(kind);
    try {
      const current = await action();
      if (current && wasNew) router.replace(`/admin/treatments/${current.id}`);
    } catch {
      setFormError(OFFLINE);
    } finally {
      setBusy(null);
    }
  }

  const saveDraft = () =>
    run("saving", async () => {
      const current = await save();
      if (current) toast({ title: "Treatment saved", variant: "success" });
      return current;
    });

  /** Publishes the saved version. The card only allows this once every change is saved. */
  const publish = () =>
    run("publishing", async () => {
      if (!treatment || dirty) return null;
      setFormError(null);
      const { data, error, response } = await client.POST("/api/v1/treatments/{treatment_id}/publish", {
        params: { path: { treatment_id: treatment.id } },
        body: { lock_version: treatment.lock_version },
      });
      if (!data) {
        setFormError(apiErrorMessage(error, "Could not publish the treatment. Please try again.", response));
        return null;
      }
      apply(data.data);
      toast({ title: "Treatment published", description: "Changes are saved and appear on the website straight away.", variant: "success" });
      return data.data;
    });

  async function remove() {
    if (!treatment) return;
    setBusy("deleting");
    try {
      const { response, error } = await client.DELETE("/api/v1/treatments/{treatment_id}", {
        params: { path: { treatment_id: treatment.id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Please try again.", response));
      toast({ title: "Treatment deleted", variant: "success" });
      router.push("/admin/treatments");
    } catch (e) {
      toast({ title: "Could not delete", description: (e as Error).message, variant: "destructive" });
      setBusy(null);
    }
  }

  return { treatment, values, errors, formError, loading, busy, dirty, setField, saveDraft, publish, remove };
}
