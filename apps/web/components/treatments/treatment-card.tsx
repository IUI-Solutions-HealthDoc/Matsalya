import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import type { TreatmentListItem } from "@/lib/treatments";
import { cn } from "@/lib/utils";
import { TreatmentImage } from "./treatment-image";

// Cards in a row alternate pink and blue: the image background (seen until a photo is added) and "Learn more"
const TONES = {
  pink: { image: "bg-blush", more: "text-rose" },
  blue: { image: "bg-sky", more: "text-sky-ink" },
};

/** Hub card. The title link is stretched over the card, so the whole card is clickable. */
export function TreatmentCard({ treatment, tone = "pink" }: { treatment: TreatmentListItem; tone?: keyof typeof TONES }) {
  return (
    <Card className="group relative flex h-full flex-col overflow-hidden p-0 transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-rose">
      <TreatmentImage image={treatment.featured_media} alt="" className={cn("aspect-[3/2] w-full", TONES[tone].image)} />
      <div className="flex flex-1 flex-col p-6">
        <CardTitle>
          <Link
            href={`/treatments/${treatment.slug}`}
            className="after:absolute after:inset-0 focus:outline-none group-hover:text-rose"
          >
            {treatment.title}
          </Link>
        </CardTitle>
        {treatment.short_description && (
          <CardDescription>{treatment.short_description}</CardDescription>
        )}
        <span
          className={cn("mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold", TONES[tone].more)}
          aria-hidden="true"
        >
          Learn more <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Card>
  );
}
