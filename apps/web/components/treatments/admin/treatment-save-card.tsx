"use client";

import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Button } from "@/components/ui/button";
import type { TreatmentAdmin } from "./treatment-form";

interface TreatmentSaveCardProps {
  treatment: TreatmentAdmin | null; // null = not saved yet
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
}

/** Status and Save. Publishing and deleting are added in the next step (PR B). */
export function TreatmentSaveCard({ treatment, dirty, saving, onSave }: TreatmentSaveCardProps) {
  const lastSaved = treatment
    ? new Date(treatment.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Not saved yet";

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">Status</h2>
        <BlogStatusBadge status={treatment?.status ?? "draft"} />
      </div>
      <div className="space-y-2.5 p-4 text-xs">
        <p className="flex justify-between gap-3">
          <span className="text-muted-foreground">Last saved</span>
          <span className="font-medium text-foreground">{lastSaved}</span>
        </p>
        {treatment?.has_pending_changes && <p className="text-amber-700">Saved changes are waiting to be published.</p>}
        {dirty && <p className="font-medium text-rose">● Unsaved changes</p>}
        <Button onClick={onSave} disabled={saving || (treatment !== null && !dirty)} className="mt-2 w-full">
          {saving ? "Saving..." : treatment ? "Save changes" : "Save draft"}
        </Button>
      </div>
    </section>
  );
}
