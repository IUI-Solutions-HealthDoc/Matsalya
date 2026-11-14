"use client";

import { useState } from "react";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { CATEGORY_PATTERN, type FaqAdmin, type Page } from "./types";

export interface FaqFormValues {
  question: string;
  answer: string;
  category: string;
  pages: Page[]; // the ticked pages; null = the FAQs page
}
type FormErrors = Partial<Record<keyof FaqFormValues, string>>;

function initialValues(faq: FaqAdmin | null): FaqFormValues {
  return {
    question: faq?.question ?? "",
    answer: faq?.answer ?? "",
    category: faq?.category ?? "general",
    pages: faq ? faq.placements.map((p) => p.treatment_id) : [null], // new: the FAQs page
  };
}

/** Same limits as the API, so most mistakes are caught before saving. */
function validate(v: FaqFormValues): FormErrors {
  const errors: FormErrors = {};
  if (!v.question.trim()) errors.question = "Please enter a question.";
  else if (v.question.trim().length > 500) errors.question = "Keep the question under 500 characters.";
  if (!v.answer.trim()) errors.answer = "Please enter an answer.";
  else if (v.answer.trim().length > 5000) errors.answer = "Keep the answer under 5000 characters.";
  if (!CATEGORY_PATTERN.test(v.category) || v.category.length > 50) {
    errors.category = "Use lowercase words joined by hyphens, e.g. costs-and-payment.";
  }
  if (v.pages.length === 0) errors.pages = "Tick at least one page.";
  return errors;
}

export function useFaqEditorForm(faq: FaqAdmin | null, onSaved: (faq: FaqAdmin) => void) {
  const [values, setValues] = useState(() => initialValues(faq));
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function setField<K extends keyof FaqFormValues>(name: K, value: FaqFormValues[K]) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined })); // clear that field's error while typing
  }

  async function save() {
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const body = {
      question: values.question.trim(),
      answer: values.answer.trim(),
      category: values.category,
      on_faqs_page: values.pages.includes(null),
      treatment_ids: values.pages.filter((p): p is string => p !== null),
    };
    setSaving(true);
    setFormError(null);
    try {
      const { data, error, response } = faq
        ? await client.PATCH("/api/v1/faqs/{faq_id}", { params: { path: { faq_id: faq.id } }, body })
        : await client.POST("/api/v1/faqs", { body });
      if (data) onSaved(data.data);
      else setFormError(apiErrorMessage(error, "Could not save the FAQ. Please try again.", response));
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return { values, errors, formError, saving, setField, save };
}
