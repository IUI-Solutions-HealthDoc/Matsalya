"use client";

import { Lock, Trash2 } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Button } from "@/components/ui/button";
import { NewTabLink } from "@/components/ui/new-tab-link";
import type { StoryAdmin } from "./types";

interface StoryPublishCardProps {
  story: StoryAdmin | null; // null = not saved yet
  dirty: boolean;
  consentObtained: boolean;
  busy: "saving" | "publishing" | "deleting" | null;
  onSave: () => void;
  onPublish: () => void;
  onDelete: () => void;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{children}</span>
    </div>
  );
}

export function StoryPublishCard(props: StoryPublishCardProps) {
  const { story, dirty, consentObtained, busy, onSave, onPublish, onDelete } = props;
  const isLive = story?.status === "published";
  const lastSaved = story
    ? new Date(story.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Not saved yet";

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">Publish</h2>
        <BlogStatusBadge status={story?.status ?? "draft"} />
      </div>
      <div className="space-y-2.5 p-4">
        <Row label="Last saved">{lastSaved}</Row>
        {story && <Row label="Version">v{story.lock_version}</Row>}
        {isLive && story?.has_pending_changes && (
          <p className="text-xs text-amber-700">Saved changes are waiting to be published.</p>
        )}
        {dirty && <p className="text-xs font-medium text-rose">● Unsaved changes</p>}

        {!consentObtained && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Tick &ldquo;Consent obtained&rdquo; to enable publishing.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button variant="outline" onClick={onSave} disabled={busy !== null}>
            {busy === "saving" ? "Saving..." : "Save draft"}
          </Button>
          <Button onClick={onPublish} disabled={busy !== null || !consentObtained}>
            {busy === "publishing" ? "Publishing..." : isLive ? "Publish changes" : "Publish"}
          </Button>
          {story && (
            <div className="col-span-2 flex flex-wrap justify-center gap-x-4 text-xs">
              {/* Shows the saved version, so unsaved edits aren't in it */}
              <NewTabLink href={`/success-stories/preview/${story.id}`}>Preview</NewTabLink>
              {/* Hidden while edits are pending: a changed address isn't live until it's published */}
              {isLive && !story.has_pending_changes && (
                <NewTabLink href={`/success-stories/${story.slug}`}>View live page</NewTabLink>
              )}
            </div>
          )}
          {story && dirty && (
            <p className="col-span-2 text-center text-[11px] text-muted-foreground">
              Save first to see your latest edits in the preview.
            </p>
          )}
          <Button
            variant="ghost"
            onClick={onDelete}
            disabled={!story || busy !== null}
            className="col-span-2 gap-1.5 text-destructive"
          >
            <Trash2 className="h-4 w-4" />
            Delete story
          </Button>
        </div>
      </div>
    </section>
  );
}
