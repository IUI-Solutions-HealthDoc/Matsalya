"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { FaqCategoryField } from "./faq-category-field";
import { FaqPagePicker } from "./faq-page-picker";
import { isTreatmentPage, NAMED_PAGES, type FaqAdmin, type TreatmentOption } from "./types";
import { useFaqEditorForm } from "./use-faq-editor-form";

interface FaqEditorModalProps {
  faq: FaqAdmin | null; // null = adding a new FAQ
  categories: string[];
  treatments: TreatmentOption[];
  onClose: () => void;
  onSaved: (faq: FaqAdmin) => void;
}

function note(faq: FaqAdmin | null) {
  if (!faq) return "New FAQs are saved as drafts. Publish one from the list to show it on the website.";
  if (faq.status === "published") {
    return "Changes are saved and appear on the website straight away.";
  }
  return "This FAQ is a draft. Publish it from the list to show it on the website.";
}

/** Makes the answer box as tall as its text (up to its max height), so it grows as you type. */
function grow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={htmlFor} className="font-semibold text-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

export function FaqEditorModal({ faq, categories, treatments, onClose, onSaved }: FaqEditorModalProps) {
  const { values, errors, formError, saving, setField, save } = useFaqEditorForm(faq, onSaved);
  // A ticked draft treatment isn't in the public list: keep it listed so saving doesn't untick it
  const pages = [
    ...NAMED_PAGES,
    ...treatments.map((t) => t.id),
    ...values.pages.filter((p) => isTreatmentPage(p) && !treatments.some((t) => t.id === p)),
  ];

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="lg"
      title={faq ? "Edit FAQ" : "Add FAQ"}
      description={note(faq)}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="faq-form" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      }
    >
      <form
        id="faq-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault(); // stop the browser reloading the page; we save with JavaScript instead
          save();
        }}
        className="space-y-4 text-sm"
      >
        {formError && (
          <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            {formError}
          </p>
        )}
        <Field label="Question" htmlFor="faq-question">
          <Input
            id="faq-question"
            value={values.question}
            onChange={(e) => setField("question", e.target.value)}
            error={errors.question}
            maxLength={500}
          />
        </Field>
        <Field label="Answer (plain text)" htmlFor="faq-answer">
          <Textarea
            id="faq-answer"
            ref={grow} // also fits a long answer when an FAQ is opened for editing
            rows={4}
            value={values.answer}
            onChange={(e) => {
              setField("answer", e.target.value);
              grow(e.currentTarget);
            }}
            error={errors.answer}
            maxLength={5000}
            className="max-h-72 resize-none"
          />
        </Field>
        <Field label="Category" htmlFor="faq-category">
          <FaqCategoryField
            value={values.category}
            onChange={(value) => setField("category", value)}
            inUse={categories}
            error={errors.category}
          />
        </Field>
        <FaqPagePicker
          label="Shown on"
          options={pages}
          value={values.pages}
          onChange={(value) => setField("pages", value)}
          treatments={treatments}
          error={errors.pages}
          compact
        />
      </form>
    </Modal>
  );
}
