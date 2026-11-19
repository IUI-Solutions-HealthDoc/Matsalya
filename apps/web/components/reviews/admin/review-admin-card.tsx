"use client";

import { HeartRating } from "@/components/common/heart-rating";
import { Button } from "@/components/ui/button";
import type { ReviewAdmin, ReviewChanges } from "./use-review-admin";

interface ReviewAdminCardProps {
  review: ReviewAdmin;
  busy: boolean;
  onPages: (changes: ReviewChanges) => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const PAGES = [
  { field: "on_homepage", label: "Homepage" },
  { field: "on_about", label: "About page" },
] as const;

const sent = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function ReviewAdminCard({ review, busy, onPages, onPublish, onUnpublish, onEdit, onDelete }: ReviewAdminCardProps) {
  const published = review.status === "published";
  const onNoPage = !review.on_homepage && !review.on_about;

  return (
    <article className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
      <p className="whitespace-pre-line break-words text-sm text-foreground">&ldquo;{review.body}&rdquo;</p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{review.name ?? "(no name)"}</span>
        {review.rating ? <HeartRating value={review.rating} /> : <span>no rating</span>}
        <span>Sent {sent(review.created_at)}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        Shown as: <b className="text-foreground">{review.display_name}</b>
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm" disabled={busy}>
          <legend className="sr-only">Show on</legend>
          {PAGES.map(({ field, label }) => (
            <label key={field} className="flex min-h-9 cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={review[field]}
                onChange={(e) => onPages({ [field]: e.target.checked })}
                className="h-4 w-4 accent-rose"
              />
              {label}
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="h-9" onClick={onEdit} disabled={busy}>
            Edit
          </Button>
          <Button variant="outline" size="sm" className="h-9 text-destructive" onClick={onDelete} disabled={busy}>
            Delete
          </Button>
          {published ? (
            <Button variant="outline" size="sm" className="h-9" onClick={onUnpublish} disabled={busy}>
              Unpublish
            </Button>
          ) : (
            <Button size="sm" className="h-9" onClick={onPublish} disabled={busy || onNoPage}>
              Publish
            </Button>
          )}
        </div>
      </div>

      {onNoPage && (
        <p className="text-xs text-muted-foreground">
          {published ? "Not shown on any page right now." : "Tick at least one page first, then publish."}
        </p>
      )}
    </article>
  );
}
