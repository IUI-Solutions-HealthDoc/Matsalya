/* eslint-disable @next/next/no-img-element -- media comes from R2/MinIO, same as the rest of the site */
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import type { TreatmentListItem } from "@/lib/treatments";
import { cn } from "@/lib/utils";

// The photo fades in from the right, like a watermark behind the panel's edge
const PHOTO_MASK =
  "[mask-image:linear-gradient(90deg,transparent,#000_60%)] [-webkit-mask-image:linear-gradient(90deg,transparent,#000_60%)]";
// Picking another treatment: a gentle half-second fade, no movement (none for "reduce motion")
const SWITCH_FADE = "animate-in fade-in duration-500 motion-reduce:animate-none";

interface TreatmentPanelProps {
  treatment: TreatmentListItem;
  groupLabel: string;
  blue: boolean;
}

/** The chosen treatment: its group, name, summary, a link to its page, and its photo on the right. */
export function TreatmentPanel({ treatment, groupLabel, blue }: TreatmentPanelProps) {
  const photo = treatment.featured_media;
  return (
    <div
      id="treatment-panel"
      role="tabpanel"
      className={cn(
        "relative grid min-h-[300px] content-center overflow-hidden rounded-3xl border p-7 sm:p-9 lg:h-[340px]",
        blue ? "border-sky-2 bg-gradient-to-r from-white to-sky" : "border-blush-2 bg-gradient-to-r from-white to-blush"
      )}
    >
      {/* A new key replays the fade when the treatment changes: photo and text fade in together, nothing moves */}
      {photo && (
        <img
          key={`photo-${treatment.id}`}
          src={photo.url}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className={`absolute inset-y-0 right-0 h-full w-[45%] object-cover opacity-50 sm:w-[52%] sm:opacity-90 ${SWITCH_FADE} ${PHOTO_MASK}`}
        />
      )}
      <div key={`text-${treatment.id}`} className={`relative max-w-full sm:max-w-[54%] ${SWITCH_FADE}`}>
        <span
          className={cn(
            "inline-block rounded-full border bg-white px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]",
            blue ? "border-sky-2 text-sky-ink" : "border-blush-2 text-rose"
          )}
        >
          {groupLabel}
        </span>
        <h3 className="mt-3.5 text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">{treatment.title}</h3>
        {treatment.short_description && <p className="mt-2 text-ink">{treatment.short_description}</p>}
        <Link href={`/treatments/${treatment.slug}`} className={buttonVariants({ className: "mt-6" })}>
          Explore this treatment →
        </Link>
      </div>
    </div>
  );
}
