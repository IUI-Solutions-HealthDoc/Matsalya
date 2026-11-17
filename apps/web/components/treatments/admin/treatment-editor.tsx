"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { MediaField } from "@/components/media/media-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { TreatmentFields } from "./treatment-fields";
import { missingForPublish } from "./treatment-form";
import { TreatmentSaveCard } from "./treatment-save-card";
import { useTreatmentEditor } from "./use-treatment-editor";

/** Create or edit one treatment. treatmentId null = a new treatment. Same layout as the story editor. */
export function TreatmentEditor({ treatmentId }: { treatmentId: string | null }) {
  const editor = useTreatmentEditor(treatmentId);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { treatment, values, errors, setField } = editor;
  const isLive = treatment?.status === "published";

  return (
    <div className="space-y-6 pb-16 md:pb-0">
      <div>
        <Link href="/admin/treatments" className="inline-flex min-h-9 items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-3.5 w-3.5" />
          Treatments
        </Link>
        <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {treatmentId ? treatment?.title || "Edit treatment" : "New treatment"}
        </h1>
        {isLive && (
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            This treatment is live. Edits are saved as a draft until you publish them.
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
          <TreatmentFields values={values} errors={errors} isLive={isLive} setField={setField} />

          <div className="space-y-6 lg:sticky lg:top-6">
            <TreatmentSaveCard
              treatment={treatment}
              dirty={editor.dirty}
              missing={missingForPublish(values)}
              busy={editor.busy}
              onSave={editor.saveDraft}
              onPublish={editor.publish}
              onDelete={() => setConfirmingDelete(true)}
            />
            <section className="rounded-xl border border-border bg-card p-4">
              <MediaField
                label="Featured image"
                description="Shown on the treatment card and page. Alt text is required on every image."
                value={values.media}
                onChange={(media) => setField("media", media)}
              />
            </section>
            <p className="px-1 text-xs text-muted-foreground">
              The questions on this treatment&apos;s page are managed in{" "}
              <Link href="/admin/faqs" className="font-semibold text-rose hover:underline">
                FAQs
              </Link>
              .
            </p>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={editor.remove}
        title="Delete this treatment?"
        description={
          isLive
            ? `"${treatment?.title ?? ""}" will be removed from the website straight away.`
            : `"${treatment?.title ?? ""}" will be deleted.`
        }
        isLoading={editor.busy === "deleting"}
      />
    </div>
  );
}
