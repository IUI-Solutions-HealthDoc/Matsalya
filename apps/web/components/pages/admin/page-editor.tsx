"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { pageKind } from "./page-form";
import { PageFields } from "./page-fields";
import { PageGalleryCard } from "./page-gallery-card";
import { PageLegalCard } from "./page-legal-card";
import { PagePublishCard } from "./page-publish-card";
import { PageStepsCard } from "./page-steps-card";
import { usePageEditor } from "./use-page-editor";

/** Edit one of the website's fixed pages. */
export function PageEditor({ pageId }: { pageId: string }) {
  const editor = usePageEditor(pageId);
  const { page, values, errors, setField } = editor;
  const isLive = page?.status === "published";

  return (
    <div className="space-y-6 pb-16 md:pb-0">
      <div>
        <Link
          href="/admin/pages"
          className="inline-flex min-h-9 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Pages
        </Link>
        <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {page?.title || "Edit page"}
        </h1>
        {isLive && (
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            This page is live. Edits are saved as a draft until you publish them.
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
        page && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-6">
              <PageFields values={values} errors={errors} setField={setField} seoOnly={pageKind(page).seoOnly} />
              {pageKind(page).hasGallery && (
                <PageGalleryCard
                  photos={values.gallery}
                  isLive={isLive}
                  onChange={(gallery) => setField("gallery", gallery)}
                />
              )}
              {pageKind(page).hasSteps && (
                <PageStepsCard steps={values.steps} error={errors.steps} onChange={(steps) => setField("steps", steps)} />
              )}
            </div>
            <div className="space-y-6 lg:sticky lg:top-6">
              <PagePublishCard
                page={page}
                dirty={editor.dirty}
                busy={editor.busy}
                onSave={editor.saveDraft}
                onPublish={editor.publish}
              />
              {page.is_legal && <PageLegalCard values={values} errors={errors} setField={setField} />}
            </div>
          </div>
        )
      )}
    </div>
  );
}
