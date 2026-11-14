"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { MediaField } from "@/components/media/media-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StoryConsentCard } from "./story-consent-card";
import { StoryFields } from "./story-fields";
import { StoryPublishCard } from "./story-publish-card";
import { useStoryEditor } from "./use-story-editor";

/** Create or edit one story. storyId null = a new story. */
export function StoryEditor({ storyId }: { storyId: string | null }) {
  const editor = useStoryEditor(storyId);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { story, values, errors, setField } = editor;
  const isLive = story?.status === "published";

  return (
    <div className="space-y-6 pb-16 md:pb-0">
      <div>
        <Link
          href="/admin/stories"
          className="inline-flex min-h-9 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Success stories
        </Link>
        <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {storyId ? story?.title || "Edit story" : "New story"}
        </h1>
        {isLive && (
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            This story is live. Edits are saved as a draft until you publish them.
          </p>
        )}
      </div>

      {editor.formError && (
        <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          {editor.formError}
        </div>
      )}

      {editor.loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <StoryFields
            values={values}
            errors={errors}
            treatments={editor.treatments}
            isLive={isLive}
            setField={setField}
          />

          <div className="space-y-6 lg:sticky lg:top-6">
            <StoryPublishCard
              story={story}
              dirty={editor.dirty}
              consentObtained={values.consentObtained}
              busy={editor.busy}
              onSave={editor.saveDraft}
              onPublish={editor.publish}
              onDelete={() => setConfirmingDelete(true)}
            />
            <StoryConsentCard values={values} errors={errors} setField={setField} />
            <section className="rounded-xl border border-border bg-card p-4">
              <MediaField
                label="Featured image"
                description="Shown on the story card and page. Alt text is required on every image."
                value={values.media}
                onChange={(media) => setField("media", media)}
              />
            </section>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={editor.remove}
        title="Delete this story?"
        description={
          isLive
            ? `"${story?.title ?? ""}" will be removed from the website straight away.`
            : `"${story?.title ?? ""}" will be deleted.`
        }
        isLoading={editor.busy === "deleting"}
      />
    </div>
  );
}
