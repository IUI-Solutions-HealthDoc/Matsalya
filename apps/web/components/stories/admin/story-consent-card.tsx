"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import type { StoryFormErrors, StoryFormValues } from "./story-form";

interface StoryConsentCardProps {
  values: StoryFormValues;
  errors: StoryFormErrors;
  setField: <K extends keyof StoryFormValues>(name: K, value: StoryFormValues[K]) => void;
}

/** The family's consent: internal record, never shown on the website. */
export function StoryConsentCard({ values, errors, setField }: StoryConsentCardProps) {
  return (
    <section className="rounded-xl border border-border bg-card">
      <h2 className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">Consent</h2>
      <div className="space-y-4 p-4">
        <label className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={values.consentObtained}
            onChange={(e) => setField("consentObtained", e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-rose"
          />
          <span>
            <span className="font-semibold text-foreground">Consent obtained from the family</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              Required. A story cannot be published without it. Unticking it removes a live story from
              the website straight away.
            </span>
          </span>
        </label>

        <Field label="Consent date" htmlFor="story-consent-date">
          <Input
            id="story-consent-date"
            type="date"
            value={values.consentDate}
            onChange={(e) => setField("consentDate", e.target.value)}
          />
        </Field>

        <Field label="Internal note" htmlFor="story-consent-note" error={errors.consentNote}>
          <Textarea
            id="story-consent-note"
            rows={2}
            value={values.consentNote}
            onChange={(e) => setField("consentNote", e.target.value)}
            placeholder="Not shown publicly"
          />
        </Field>
      </div>
    </section>
  );
}
