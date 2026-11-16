"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import {
  changedFields,
  hasText,
  initialValues,
  slugify,
  toBody,
  validate,
  type StoryFormErrors,
  type StoryFormValues,
} from "./story-form";
import type { StoryAdmin } from "./types";

export interface TreatmentOption {
  id: string;
  title: string;
}

/** Loads one story (or starts a new one) and saves, publishes or deletes it. */
export function useStoryEditor(storyId: string | null) {
  const router = useRouter();
  const { toast } = useToast();
  const [story, setStory] = useState<StoryAdmin | null>(null);
  const [values, setValues] = useState<StoryFormValues>(() => initialValues(null));
  const [saved, setSaved] = useState(() => toBody(initialValues(null)));
  const [slugEdited, setSlugEdited] = useState(storyId !== null); // keep an existing address
  const [errors, setErrors] = useState<StoryFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [treatments, setTreatments] = useState<TreatmentOption[]>([]);
  const [loading, setLoading] = useState(storyId !== null);
  const [busy, setBusy] = useState<"saving" | "publishing" | "deleting" | null>(null);

  const apply = useCallback((s: StoryAdmin) => {
    setStory(s);
    setValues(initialValues(s));
    setSaved(toBody(initialValues(s)));
  }, []);

  useEffect(() => {
    client.GET("/api/v1/treatments").then(({ data }) => {
      setTreatments(data?.data.map(({ id, title }) => ({ id, title })) ?? []);
    });
    if (!storyId) return;
    client
      .GET("/api/v1/stories/admin/{story_id}", { params: { path: { story_id: storyId } } })
      .then(({ data, error }) => {
        if (data) apply(data.data);
        else setFormError(apiErrorMessage(error, "Could not load this story."));
      })
      .catch(() => setFormError("Could not reach the server. Please try again."))
      .finally(() => setLoading(false));
  }, [storyId, apply]);

  const dirty = JSON.stringify(toBody(values)) !== JSON.stringify(saved);

  // Warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function setField<K extends keyof StoryFormValues>(name: K, value: StoryFormValues[K]) {
    setValues((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "title" && !slugEdited) next.slug = slugify(String(value));
      return next;
    });
    if (name === "slug") setSlugEdited(true);
    setErrors((prev) => ({ ...prev, [name]: undefined })); // clear that field's error while typing
  }

  /** Saves the form. Returns the saved story, or null if it couldn't be saved. */
  async function save(): Promise<StoryAdmin | null> {
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return null;
    if (story && !dirty) return story;

    setFormError(null);
    const body = toBody(values);
    try {
      const { data, error } = story
        ? await client.PATCH("/api/v1/stories/{story_id}", {
            params: { path: { story_id: story.id } },
            body: { ...changedFields(body, saved), lock_version: story.lock_version },
          })
        : await client.POST("/api/v1/stories", { body });
      if (!data) {
        setFormError(apiErrorMessage(error, "Could not save the story. Please try again."));
        return null;
      }
      apply(data.data);
      return data.data;
    } catch {
      setFormError("Could not reach the server. Please try again.");
      return null;
    }
  }

  /** A new story gets its own address once saved, so a reload keeps editing it. */
  function openSaved(saved: StoryAdmin, wasNew: boolean) {
    if (wasNew) router.replace(`/admin/stories/${saved.id}`);
  }

  async function saveDraft() {
    const wasNew = !story;
    setBusy("saving");
    const current = await save();
    setBusy(null);
    if (!current) return;
    toast({ title: "Story saved", variant: "success" });
    openSaved(current, wasNew);
  }

  async function publish() {
    if (!hasText(values.content)) {
      setErrors((prev) => ({ ...prev, content: "Write the story before publishing it." }));
      return;
    }
    const wasNew = !story;
    setBusy("publishing");
    let current: StoryAdmin | null = null;
    try {
      current = await save(); // publish exactly what's on screen
      if (!current) return;
      const { data, error } = await client.POST("/api/v1/stories/{story_id}/publish", {
        params: { path: { story_id: current.id } },
        body: { lock_version: current.lock_version },
      });
      if (!data) {
        setFormError(apiErrorMessage(error, "Could not publish the story. Please try again."));
        return;
      }
      apply(data.data);
      toast({ title: "Story published", description: "It now appears on the website.", variant: "success" });
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setBusy(null);
      if (current) openSaved(current, wasNew); // even if publishing failed, the draft was saved
    }
  }

  async function remove() {
    if (!story) return;
    setBusy("deleting");
    try {
      const { response, error } = await client.DELETE("/api/v1/stories/{story_id}", {
        params: { path: { story_id: story.id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Please try again."));
      toast({ title: "Story deleted", variant: "success" });
      router.push("/admin/stories");
    } catch (e) {
      toast({ title: "Could not delete", description: (e as Error).message, variant: "destructive" });
      setBusy(null);
    }
  }

  return {
    story, values, errors, formError, treatments, loading, busy, dirty,
    setField, saveDraft, publish, remove,
  };
}
