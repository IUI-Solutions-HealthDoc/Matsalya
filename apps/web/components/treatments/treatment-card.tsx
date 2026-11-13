import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import type { TreatmentListItem } from "@/lib/treatments";
import { TreatmentImage } from "./treatment-image";

/** Hub/homepage card. The title link is stretched over the card, so the whole card is clickable. */
export function TreatmentCard({ treatment }: { treatment: TreatmentListItem }) {
  return (
    <Card className="group relative flex h-full flex-col overflow-hidden p-0 transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-rose">
      <TreatmentImage image={treatment.featured_media} alt="" className="aspect-[3/2] w-full" />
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
          className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-rose"
          aria-hidden="true"
        >
          Learn more <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Card>
  );
}
