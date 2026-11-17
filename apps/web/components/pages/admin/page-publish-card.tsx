"use client";

import { ExternalLink } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PageAdmin } from "./types";

interface PagePublishCardProps {
  page: PageAdmin;
  dirty: boolean;
  busy: "saving" | "publishing" | null;
  onSave: () => void;
  onPublish: () => void;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground">{children}</span>
    </div>
  );
}

export function PagePublishCard({ page, dirty, busy, onSave, onPublish }: PagePublishCardProps) {
  const isLive = page.status === "published";
  // A live page with nothing new has nothing to publish (the API refuses it)
  const canPublish = !isLive || dirty || page.has_pending_changes;
  const lastSaved = new Date(page.updated_at).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">Publish</h2>
        <BlogStatusBadge status={page.status} />
      </div>
      <div className="space-y-2.5 p-4">
        <Row label="Address">/{page.slug}</Row>
        <Row label="Last saved">{lastSaved}</Row>
        {page.is_legal && <Row label="Published version">v{page.version}</Row>}
        {isLive && page.has_pending_changes && (
          <p className="text-xs text-amber-700">Saved changes are waiting to be published.</p>
        )}
        {dirty && <p className="text-xs font-medium text-rose">● Unsaved changes</p>}
        {page.is_legal && (
          <p className="text-xs text-muted-foreground">
            Publishing saves a new numbered version. Enquiries record which version the visitor agreed to.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button variant="outline" onClick={onSave} disabled={busy !== null || !dirty}>
            {busy === "saving" ? "Saving..." : "Save draft"}
          </Button>
          <Button onClick={onPublish} disabled={busy !== null || !canPublish}>
            {busy === "publishing" ? "Publishing..." : isLive ? "Publish changes" : "Publish"}
          </Button>
          {isLive && (
            <a
              href={`/${page.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "ghost" }), "col-span-2 gap-1.5")}
            >
              <ExternalLink className="h-4 w-4" />
              View on website
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
