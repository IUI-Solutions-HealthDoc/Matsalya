import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import type { TreatmentDetail } from "@/lib/treatments";
import { TreatmentImage } from "./treatment-image";

export function TreatmentHero({ treatment }: { treatment: TreatmentDetail }) {
  const image = treatment.featured_media;
  return (
    <Section tone="blush-fade">
      <nav aria-label="Breadcrumb" className="mb-8 text-xs text-mutedInk">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-rose">
              Home
            </Link>
          </li>
          <li className="flex items-center gap-1.5">
            <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            <Link href="/treatments" className="hover:text-rose">
              Treatments
            </Link>
          </li>
          <li aria-current="page" className="flex min-w-0 items-center gap-1.5 font-medium text-ink">
            <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{treatment.title}</span>
          </li>
        </ol>
      </nav>

      <div className="grid items-center gap-10 md:grid-cols-2">
        <div className="min-w-0">
          <span className="eyebrow mb-3 block">Treatment</span>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">
            {treatment.title}
          </h1>
          {treatment.short_description && (
            <p className="mt-4 text-lg leading-relaxed text-mutedInk">
              {treatment.short_description}
            </p>
          )}
          <Link href="/contact" className={buttonVariants({ className: "mt-8" })}>
            Book Your Consultation
          </Link>
        </div>
        <TreatmentImage
          image={image}
          alt={image?.alt_text ?? treatment.title}
          priority
          className="aspect-[3/2] w-full rounded-3xl border border-line"
        />
      </div>
    </Section>
  );
}
