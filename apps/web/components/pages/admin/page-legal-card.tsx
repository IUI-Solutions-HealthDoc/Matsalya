"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { PageFormErrors, PageFormValues } from "./page-form";

interface PageLegalCardProps {
  values: PageFormValues;
  errors: PageFormErrors;
  setField: <K extends keyof PageFormValues>(name: K, value: PageFormValues[K]) => void;
}

/** Who last checked the legal text: an internal record, never shown on the website. */
export function PageLegalCard({ values, errors, setField }: PageLegalCardProps) {
  return (
    <section className="rounded-xl border border-border bg-card">
      <h2 className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">Legal review</h2>
      <div className="space-y-4 p-4">
        <p className="text-xs text-muted-foreground">
          Not shown publicly. Saving updates it straight away, without publishing.
        </p>
        <Field label="Reviewed by" htmlFor="page-reviewed-by" error={errors.reviewedBy}>
          <Input
            id="page-reviewed-by"
            value={values.reviewedBy}
            onChange={(e) => setField("reviewedBy", e.target.value)}
            placeholder="e.g. legal advisor's name"
          />
        </Field>
        <Field label="Reviewed on" htmlFor="page-reviewed-on">
          <Input
            id="page-reviewed-on"
            type="date"
            value={values.reviewedOn}
            onChange={(e) => setField("reviewedOn", e.target.value)}
          />
        </Field>
      </div>
    </section>
  );
}
