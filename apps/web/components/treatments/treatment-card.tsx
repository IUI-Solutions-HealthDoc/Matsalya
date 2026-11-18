import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import type { TreatmentListItem } from "@/lib/treatments";
import { cn } from "@/lib/utils";
import { TreatmentImage } from "./treatment-image";

// Cards in a row alternate pink and blue: image background (seen until a photo is added), shadow,
// the line under the image, the title on hover and "Learn more"
const TONES = {
  pink: {
    image: "bg-blush",
    more: "text-rose",
    title: "group-hover:text-rose",
    line: "after:bg-gradient-to-r after:from-rose after:to-rose/40",
    shadow: "shadow-[0_4px_16px_rgba(143,58,98,0.10)] hover:shadow-[0_14px_32px_rgba(143,58,98,0.20)]",
  },
  blue: {
    image: "bg-sky",
    more: "text-sky-ink",
    title: "group-hover:text-sky-ink",
    line: "after:bg-gradient-to-r after:from-sky-ink after:to-sky-ink/40",
    shadow: "shadow-[0_4px_16px_rgba(63,111,149,0.12)] hover:shadow-[0_14px_32px_rgba(63,111,149,0.22)]",
  },
};

/** Hub card. The title link is stretched over the card, so the whole card is clickable. */
export function TreatmentCard({ treatment, tone = "pink" }: { treatment: TreatmentListItem; tone?: keyof typeof TONES }) {
  const colors = TONES[tone];
  return (
    // A soft shadow always; on hover a deeper one and a small lift (no movement for reduced motion)
    <Card
      className={cn(
        "group relative flex h-full flex-col overflow-hidden p-0 transition duration-200 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-rose motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        colors.shadow
      )}
    >
      {/* On hover a soft line glides in under the image from the left, easing to a stop */}
      <div
        className={cn(
          "relative after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:origin-left after:scale-x-0 after:rounded-full after:opacity-60 after:transition-[transform,opacity] after:duration-700 after:ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:after:scale-x-100 group-hover:after:opacity-100 motion-reduce:after:transition-none",
          colors.line
        )}
      >
        <TreatmentImage image={treatment.featured_media} alt="" className={cn("aspect-[3/2] w-full", colors.image)} />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <CardTitle>
          <Link
            href={`/treatments/${treatment.slug}`}
            className={cn("transition-colors duration-300 after:absolute after:inset-0 focus:outline-none", colors.title)}
          >
            {treatment.title}
          </Link>
        </CardTitle>
        {treatment.short_description && (
          <CardDescription>{treatment.short_description}</CardDescription>
        )}
        <span
          className={cn("mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold", colors.more)}
          aria-hidden="true"
        >
          Learn more <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Card>
  );
}
