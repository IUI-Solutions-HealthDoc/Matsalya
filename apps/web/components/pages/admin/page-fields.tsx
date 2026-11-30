"use client";

import { Field, Optional } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Textarea } from "@/components/ui/textarea";
import type { PageFormErrors, PageFormValues } from "./page-form";

interface PageFieldsProps {
  values: PageFormValues;
  errors: PageFormErrors;
  setField: <K extends keyof PageFormValues>(name: K, value: PageFormValues[K]) => void;
  seoOnly?: boolean; // the page's text is written in the website code: show only the search engine fields
}

/** The page's public content: title, text and search engine details. */
export function PageFields({ values, errors, setField, seoOnly = false }: PageFieldsProps) {
  return (
    <div className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-6">
      {seoOnly ? (
        <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground sm:text-sm">
          This page&apos;s text is part of the website design. Here you can edit how it appears in Google; its
          questions are edited in Admin → FAQs.
        </p>
      ) : (
        <>
          <Field label="Title" htmlFor="page-title" error={errors.title}>
            <Input id="page-title" value={values.title} onChange={(e) => setField("title", e.target.value)} />
          </Field>

          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-foreground">Page content</p>
            <RichTextEditor
              value={values.body}
              onChange={(body) => setField("body", body)}
              placeholder="Write the page..."
              label="Page content"
            />
            {errors.body ? (
              <p className="text-xs text-destructive">{errors.body}</p>
            ) : (
              <p className="text-xs text-muted-foreground">Needed before publishing. Drafts can be saved without it.</p>
            )}
          </div>
        </>
      )}

      <Field
        label={<>SEO title <Optional /></>}
        htmlFor="page-meta-title"
        error={errors.metaTitle}
        hint="Shown in Google results and the browser tab. Uses the page title if empty."
      >
        <Input
          id="page-meta-title"
          value={values.metaTitle}
          onChange={(e) => setField("metaTitle", e.target.value)}
        />
      </Field>

      <Field
        label={<>SEO description <Optional /></>}
        htmlFor="page-meta-description"
        error={errors.metaDescription}
        hint="The short summary under the link in Google results. About 150 characters works best."
      >
        <Textarea
          id="page-meta-description"
          rows={3}
          value={values.metaDescription}
          onChange={(e) => setField("metaDescription", e.target.value)}
        />
      </Field>
    </div>
  );
}
