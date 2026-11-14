"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { StoryAdminTable } from "@/components/stories/admin/story-admin-table";
import { useStoryList } from "@/components/stories/admin/use-story-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";

export default function AdminStoriesPage() {
  const list = useStoryList();
  const deletingLive = list.deleting?.status === "published";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Success stories
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Patient stories shown on the website. A story can only be published once the family&apos;s
            consent is recorded.
          </p>
        </div>
        <Link
          href="/admin/stories/new"
          className={cn(buttonVariants(), "gap-1.5 self-start px-4 sm:self-auto")}
        >
          <Plus className="h-4 w-4" />
          New story
        </Link>
      </div>

      {list.loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <span>{list.loadError}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={list.load}>
            Try again
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <StoryAdminTable stories={list.stories} loading={list.loading} onDelete={list.setDeleting} />
      </div>

      <ConfirmDialog
        isOpen={list.deleting !== null}
        onClose={() => list.setDeleting(null)}
        onConfirm={list.confirmDelete}
        title="Delete this story?"
        description={
          deletingLive
            ? `"${list.deleting?.title ?? ""}" will be removed from the website straight away.`
            : `"${list.deleting?.title ?? ""}" will be deleted.`
        }
        isLoading={list.isDeleting}
      />
    </div>
  );
}
