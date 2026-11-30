"use client";

import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Field, Optional } from "@/components/ui/field";
import type { StoryFormErrors, StoryFormValues } from "./story-form";
import type { TreatmentOption } from "./use-story-editor";

interface StoryFieldsProps {
  values: StoryFormValues;
  errors: StoryFormErrors;
  treatments: TreatmentOption[];
  isLive: boolean;
  setField: <K extends keyof StoryFormValues>(name: K, value: StoryFormValues[K]) => void;
}

const SELECT_CLASS =
  "flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:border-rose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/20";

/** The story's public content: title, address, names, treatment, text, video. */
export function StoryFields({ values, errors, treatments, isLive, setField }: StoryFieldsProps) {
  // Keep a linked draft treatment selectable: it isn't in the public list
  const unlisted =
    values.treatmentId && !treatments.some((t) => t.id === values.treatmentId) ? values.treatmentId : null;

  return (
    <div className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-6">
      <Field label="Title" htmlFor="story-title" error={errors.title}>
        <Input
          id="story-title"
          value={values.title}
          onChange={(e) => setField("title", e.target.value)}
          placeholder="e.g. After three years of waiting"
        />
      </Field>

      <Field
        label="Address (slug)"
        htmlFor="story-slug"
        error={errors.slug}
        hint={
          isLive
            ? "Changing the address of a live story changes its web link."
            : `Shown as /success-stories/${values.slug || "…"}. Lowercase words with hyphens.`
        }
      >
        <Input
          id="story-slug"
          value={values.slug}
          onChange={(e) => setField("slug", e.target.value)}
          className="font-mono"
        />
      </Field>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          label={<>Patient names <Optional /></>}
          htmlFor="story-names"
          error={errors.patientNames}
          hint="e.g. Neha & Rohan. Never add doctor names."
        >
          <Input
            id="story-names"
            value={values.patientNames}
            onChange={(e) => setField("patientNames", e.target.value)}
          />
        </Field>

        <Field label={<>Treatment <Optional /></>} htmlFor="story-treatment">
          <select
            id="story-treatment"
            value={values.treatmentId}
            onChange={(e) => setField("treatmentId", e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">None</option>
            {treatments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
            {unlisted && <option value={unlisted}>Current treatment (not published)</option>}
          </select>
        </Field>
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-foreground">Story</p>
        <RichTextEditor
          value={values.content}
          onChange={(content) => setField("content", content)}
          placeholder="Tell the family's story in their words..."
          label="Story"
        />
        {errors.content ? (
          <p className="text-xs text-destructive">{errors.content}</p>
        ) : (
          <p className="text-xs text-muted-foreground">Needed before publishing. Drafts can be saved without it.</p>
        )}
      </div>

      <Field
        label={<>Video link <Optional /></>}
        htmlFor="story-video"
        error={errors.videoUrl}
        hint="YouTube or Vimeo. If the video is removed from YouTube it is hidden on the page."
      >
        <Input
          id="story-video"
          type="url"
          value={values.videoUrl}
          onChange={(e) => setField("videoUrl", e.target.value)}
          placeholder="https://"
        />
      </Field>

      <label className="flex min-h-9 items-center gap-2.5 text-sm text-foreground">
        <input
          type="checkbox"
          checked={values.isFeatured}
          onChange={(e) => setField("isFeatured", e.target.checked)}
          className="h-4 w-4 accent-rose"
        />
        Featured story (shown first on the stories page and on the homepage)
      </label>
    </div>
  );
}
