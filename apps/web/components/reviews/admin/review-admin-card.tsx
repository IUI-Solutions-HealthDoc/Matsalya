"use client";

import { HeartRating } from "@/components/common/heart-rating";
import { Button } from "@/components/ui/button";
import { PAGE_LABELS, PAGE_LIMITS, type PageField, type ReviewAdmin, type ReviewChanges } from "./use-review-admin";

interface ReviewAdminCardProps {
  review: ReviewAdmin;
  full: Record<PageField, boolean>; // pages that already have their limit of published reviews
  busy: boolean;
  onPages: (changes: ReviewChanges) => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const PAGES: PageField[] = ["on_homepage", "on_about"];

const sent = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function hint(review: ReviewAdmin, blocked: PageField[]) {
  const published = review.status === "published";
  if (blocked.length) {
    const names = blocked.map((p) => `${PAGE_LABELS[p]} (${PAGE_LIMITS[p]}/${PAGE_LIMITS[p]})`).join(" and ");
    return published
      ? `${names} full: untick a review there to add this one.`
      : `${names} full: untick a review there, or untick it here, before publishing.`;
  }
  if (!review.on_homepage && !review.on_about) {
    return published ? "Not shown on any page right now." : "Tick at least one page first, then publish.";
  }
  return null;
}

export function ReviewAdminCard({ review, full, busy, onPages, onPublish, onUnpublish, onEdit, onDelete }: ReviewAdminCardProps) {
  const published = review.status === "published";
  // A published review can't be added to a full page; a pending one ticked for a full page can't be published
  const blocked = PAGES.filter((p) => full[p] && (published ? !review[p] : review[p]));
  const note = hint(review, blocked);

  return (
    // relative: keeps the hidden "Show on" label inside the card, or it stretches the whole admin page
    <article className="relative min-w-0 space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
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
          {PAGES.map((field) => {
            const locked = published && blocked.includes(field);
            return (
              <label key={field} className="flex min-h-9 cursor-pointer items-center gap-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
                <input
                  type="checkbox"
                  checked={review[field]}
                  disabled={locked}
                  onChange={(e) => onPages({ [field]: e.target.checked })}
                  className="h-4 w-4 accent-rose"
                />
                {PAGE_LABELS[field]}
              </label>
            );
          })}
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
            <Button size="sm" className="h-9" onClick={onPublish} disabled={busy || note !== null}>
              Publish
            </Button>
          )}
        </div>
      </div>

      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </article>
  );
}
