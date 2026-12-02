"use client";

import { Field, Optional } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Textarea } from "@/components/ui/textarea";
import { RepeatableList } from "@/components/common/repeatable-list";
import { TREATMENT_GROUPS } from "@/lib/treatment-groups";
import type { TreatmentFormErrors, TreatmentFormValues } from "./treatment-form";

interface TreatmentFieldsProps {
  values: TreatmentFormValues;
  errors: TreatmentFormErrors;
  isLive: boolean;
  setField: <K extends keyof TreatmentFormValues>(name: K, value: TreatmentFormValues[K]) => void;
}

/** The treatment's public content, in the order it appears on its page. */
export function TreatmentFields({ values, errors, isLive, setField }: TreatmentFieldsProps) {
  return (
    <div className="space-y-6 rounded-xl border border-border bg-card p-4 sm:p-6">
      <Field label="Title" htmlFor="t-title" error={errors.title}>
        <Input id="t-title" value={values.title} onChange={(e) => setField("title", e.target.value)} placeholder="e.g. IVF (In Vitro Fertilisation)" />
      </Field>

      <Field
        label="Address (slug)"
        htmlFor="t-slug"
        error={errors.slug}
        hint={isLive ? "Changing a live treatment's address changes its web link (the old link will redirect)." : `Shown as /treatments/${values.slug || "…"}.`}
      >
        <Input id="t-slug" value={values.slug} onChange={(e) => setField("slug", e.target.value)} className="font-mono" />
      </Field>

      <Field label="Short description" htmlFor="t-short" error={errors.shortDescription} hint="One or two sentences for the treatment card and the top of the page. Needed before publishing.">
        <Textarea id="t-short" rows={3} value={values.shortDescription} onChange={(e) => setField("shortDescription", e.target.value)} />
      </Field>

      <Field
        label="Group"
        htmlFor="t-group"
        hint="Choose where this treatment appears on the website. A group is needed before publishing."
      >
        <select
          id="t-group"
          value={values.category}
          onChange={(e) => setField("category", e.target.value as TreatmentFormValues["category"])}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-rose focus:ring-2 focus:ring-rose/20"
        >
          <option value="">No group yet</option>
          {TREATMENT_GROUPS.map((g) => (
            <option key={g.key} value={g.key}>
              {g.label}
            </option>
          ))}
        </select>
      </Field>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-foreground">Overview</p>
        <RichTextEditor
          value={values.body}
          onChange={(body) => setField("body", body)}
          placeholder="Explain the treatment in plain words..."
          label="Overview"
        />
        <p className="text-xs text-muted-foreground">
          The main text of the treatment page. Needed before publishing; drafts can be saved without it.
        </p>
      </div>

      <RepeatableList
        label={<>Who it&apos;s for <Optional /></>}
        hint="Common reasons this treatment is considered."
        items={values.whoItsFor}
        fields={[{ key: "title", label: "Reason, e.g. Blocked fallopian tubes" }, { key: "text", label: "A short explanation", long: true }]}
        blank={{ title: "", text: "" }}
        addLabel="Add a reason"
        error={errors.whoItsFor}
        onChange={(items) => setField("whoItsFor", items)}
      />

      <RepeatableList
        label="Process steps"
        hint="The usual steps, in order. At least one is needed before publishing."
        items={values.steps}
        fields={[
          { key: "title", label: "Step, e.g. Ovarian stimulation" },
          { key: "description", label: "What happens in this step", long: true },
          { key: "duration", label: "How long (optional), e.g. 10–12 days" },
        ]}
        blank={{ title: "", description: "", duration: "" }}
        addLabel="Add a step"
        error={errors.steps}
        onChange={(items) => setField("steps", items)}
      />

      <fieldset className="grid grid-cols-1 gap-4 border-t border-border pt-5">
        <legend className="pt-5 text-sm font-semibold text-foreground">Search engines <Optional /></legend>
        <Field label="Page title" htmlFor="t-meta-title" hint="Shown in Google results and the browser tab. Leave empty to use the title.">
          <Input id="t-meta-title" value={values.metaTitle} onChange={(e) => setField("metaTitle", e.target.value)} />
        </Field>
        <Field label="Description" htmlFor="t-meta-desc" error={errors.metaDescription} hint="Shown under the title in Google. Leave empty to use the short description.">
          <Textarea id="t-meta-desc" rows={2} value={values.metaDescription} onChange={(e) => setField("metaDescription", e.target.value)} />
        </Field>
      </fieldset>
    </div>
  );
}
