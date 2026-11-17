"use client";

import { ExternalLink, Trash2 } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Button } from "@/components/ui/button";
import type { TreatmentAdmin } from "./treatment-form";

interface TreatmentSaveCardProps {
  treatment: TreatmentAdmin | null; // null = not saved yet
  dirty: boolean;
  missing: string[]; // what's still needed before publishing
  busy: "saving" | "publishing" | "deleting" | null;
  onSave: () => void;
  onPublish: () => void;
  onDelete: () => void;
}

/** Status, Save, Publish and Delete. Same layout as the story publish card. */
export function TreatmentSaveCard(props: TreatmentSaveCardProps) {
  const { treatment, dirty, missing, busy, onSave, onPublish, onDelete } = props;
  const isLive = treatment?.status === "published";
  const lastSaved = treatment
    ? new Date(treatment.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Not saved yet";
  // Publish only what's saved: unsaved edits must be saved first
  const canPublish = treatment !== null && !dirty && missing.length === 0 && (!isLive || treatment.has_pending_changes);

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">Publish</h2>
        <BlogStatusBadge status={treatment?.status ?? "draft"} />
      </div>
      <div className="space-y-2.5 p-4 text-xs">
        <p className="flex justify-between gap-3">
          <span className="text-muted-foreground">Last saved</span>
          <span className="font-medium text-foreground">{lastSaved}</span>
        </p>
        {treatment?.has_pending_changes && <p className="text-amber-700">Saved changes are waiting to be published.</p>}
        {dirty && <p className="font-medium text-rose">● Unsaved changes. Save them before publishing.</p>}
        {missing.length > 0 && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
            Before publishing, add {missing.join(", ")}.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button variant="outline" onClick={onSave} disabled={busy !== null || (treatment !== null && !dirty)}>
            {busy === "saving" ? "Saving..." : treatment ? "Save changes" : "Save draft"}
          </Button>
          <Button onClick={onPublish} disabled={busy !== null || !canPublish}>
            {busy === "publishing" ? "Publishing..." : isLive ? "Publish changes" : "Publish"}
          </Button>
          {treatment && (
            <div className="col-span-2 flex flex-wrap justify-center gap-x-4">
              {/* Shows the saved version, so unsaved edits aren't in it */}
              <NewTabLink href={`/treatments/preview/${treatment.id}`}>Preview</NewTabLink>
              {/* Hidden while edits are pending: a changed address isn't live until it's published */}
              {isLive && !treatment.has_pending_changes && (
                <NewTabLink href={`/treatments/${treatment.slug}`}>View live page</NewTabLink>
              )}
            </div>
          )}
          <Button variant="ghost" onClick={onDelete} disabled={!treatment || busy !== null} className="col-span-2 gap-1.5 text-destructive">
            <Trash2 className="h-4 w-4" />
            Delete treatment
          </Button>
        </div>
      </div>
    </section>
  );
}

function NewTabLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="flex min-h-9 items-center gap-1.5 font-semibold text-rose hover:underline">
      {children} <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}
