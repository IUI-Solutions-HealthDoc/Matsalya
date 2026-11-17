"use client";

import { useState } from "react";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import type { StatAdmin } from "./use-stats-admin";

const FIELDS = ["label", "value", "note", "key", "source_note"] as const;
type Field = (typeof FIELDS)[number];
export type StatFormValues = Record<Field, string>;

/** Same limits as the API, so most mistakes are caught before saving. */
function validate(v: StatFormValues): Partial<StatFormValues> {
  const errors: Partial<StatFormValues> = {};
  if (!v.label.trim()) errors.label = "Please enter a label.";
  if (!v.value.trim()) errors.value = "Please enter a value, e.g. 1,800+.";
  else if (v.value.trim().length > 50) errors.value = "Keep the value under 50 characters.";
  if (v.key && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.key)) errors.key = "Use lowercase words joined by hyphens.";
  return errors;
}

export function useStatEditorForm(stat: StatAdmin | null, onSaved: (stat: StatAdmin) => void) {
  const [values, setValues] = useState<StatFormValues>(() =>
    Object.fromEntries(FIELDS.map((f) => [f, stat?.[f] ?? ""])) as StatFormValues
  );
  const [errors, setErrors] = useState<Partial<StatFormValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function setField(name: Field, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function save() {
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    // Empty optional fields are saved as "none", not as empty text
    const body = Object.fromEntries(FIELDS.map((f) => [f, values[f].trim() || null])) as Record<Field, string>;
    setSaving(true);
    setFormError(null);
    try {
      const { data, error, response } = stat
        ? await client.PATCH("/api/v1/stats/{stat_id}", {
            params: { path: { stat_id: stat.id } },
            body: { ...body, lock_version: stat.lock_version }, // 409 if someone else saved first
          })
        : await client.POST("/api/v1/stats", { body });
      if (data) onSaved(data.data);
      else setFormError(apiErrorMessage(error, "Could not save the stat. Please try again.", response));
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return { values, errors, formError, saving, setField, save };
}
