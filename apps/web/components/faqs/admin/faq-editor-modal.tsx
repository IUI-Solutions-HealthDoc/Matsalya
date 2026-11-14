"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { shownOnLabel, type FaqAdmin, type TreatmentOption } from "./types";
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
  // Keep a draft treatment selectable: it isn't in the public list, and losing it would unlink the FAQ
  const linkedElsewhere =
    values.treatmentId && !treatments.some((t) => t.id === values.treatmentId) ? values.treatmentId : null;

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
            rows={6}
            value={values.answer}
            onChange={(e) => setField("answer", e.target.value)}
            error={errors.answer}
            maxLength={5000}
          />
        </Field>
        <Field label="Shown on" htmlFor="faq-shown-on">
          <select
            id="faq-shown-on"
            value={values.treatmentId}
            onChange={(e) => setField("treatmentId", e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-rose/20"
          >
            <option value="">{shownOnLabel(null, treatments)}</option>
            {treatments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
            {linkedElsewhere && <option value={linkedElsewhere}>{shownOnLabel(linkedElsewhere, treatments)}</option>}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="faq-category">
            <Input
              id="faq-category"
              list="faq-categories"
              value={values.category}
              onChange={(e) => setField("category", e.target.value.toLowerCase())}
              error={errors.category}
              maxLength={50}
            />
            <datalist id="faq-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Order (lower shows first)" htmlFor="faq-order">
            <Input
              id="faq-order"
              type="number"
              min={0}
              inputMode="numeric"
              value={values.order}
              onChange={(e) => setField("order", e.target.value)}
              error={errors.order}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
