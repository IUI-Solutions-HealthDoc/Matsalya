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

/** Loads one treatment (or starts a new one) and saves it. Mirrors the story editor. */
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
  const [saving, setSaving] = useState(false);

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
      .catch(() => setFormError("Could not reach the server. Please try again."))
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

  async function save() {
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0 || (treatment && !dirty)) return;

    setSaving(true);
    setFormError(null);
    const body = toBody(values);
    try {
      const { data, error, response } = treatment
        ? await client.PATCH("/api/v1/treatments/{treatment_id}", {
            params: { path: { treatment_id: treatment.id } },
            body: { ...changedFields(body, saved), lock_version: treatment.lock_version },
          })
        : await client.POST("/api/v1/treatments", { body });
      if (!data) {
        setFormError(apiErrorMessage(error, "Could not save the treatment. Please try again.", response));
        return;
      }
      apply(data.data);
      toast({ title: "Treatment saved", variant: "success" });
      // A new treatment gets its own address once saved, so a reload keeps editing it
      if (!treatment) router.replace(`/admin/treatments/${data.data.id}`);
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return { treatment, values, errors, formError, loading, saving, dirty, setField, save };
}
