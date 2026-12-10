/* eslint-disable @next/next/no-img-element -- media comes from R2/MinIO, same as the rest of the site */
import Link from "next/link";
import type { AnimationEventHandler } from "react";
import { buttonVariants } from "@/components/ui/button";
import type { TreatmentListItem } from "@/lib/treatments";
import { cn } from "@/lib/utils";

interface DeckCardProps {
  treatment: TreatmentListItem;
  /** Shown on the top card only: "For women". Back cards are just a photo. */
  tag?: string;
  className?: string;
  onAnimationEnd?: AnimationEventHandler;
}

/** One card of the deck: the treatment's photo, and on the top card its name, summary and link. */
export function DeckCard({ treatment, tag, className, onAnimationEnd }: DeckCardProps) {
  const photo = treatment.featured_media;
  return (
    <div
      aria-hidden={tag ? undefined : true}
      onAnimationEnd={onAnimationEnd}
      className={cn(
        "td-card absolute inset-x-3 bottom-4 top-0 sm:inset-x-14 flex flex-col overflow-hidden rounded-3xl border-[1.5px] border-line bg-white shadow-[0_24px_40px_-30px_rgb(43_33_40/0.6)] lg:inset-x-16 lg:bottom-5",
        className
      )}
    >
      {photo ? (
        <img src={photo.url} alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover object-top" />
      ) : (
        <span className="min-h-0 flex-1 bg-gradient-to-br from-[var(--soft)] to-white" />
      )}
      {tag && (
        <div className="flex flex-col gap-2 px-6 pb-5 pt-4">
          <span className="self-start rounded-full border border-[var(--edge)] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--c)]">
            {tag}
          </span>
          <h3 className="text-xl font-bold leading-tight tracking-tight text-ink">{treatment.title}</h3>
          {treatment.short_description && <p className="text-sm text-ink/85">{treatment.short_description}</p>}
          <Link href={`/treatments/${treatment.slug}`} className={cn(buttonVariants(), "mt-1 self-start bg-[var(--c)] hover:bg-[var(--c)] hover:brightness-110")}>
            Explore this treatment →
          </Link>
        </div>
      )}
    </div>
  );
}
