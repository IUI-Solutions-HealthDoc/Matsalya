import Link from "next/link";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import type { TreatmentDetail } from "@/lib/treatments";
import { TreatmentImage } from "./treatment-image";
import { treatmentCrumbs } from "./treatment-json-ld";

export function TreatmentHero({ treatment }: { treatment: TreatmentDetail }) {
  const image = treatment.featured_media;
  return (
    <Section tone="blush-fade">
      <Breadcrumb crumbs={treatmentCrumbs(treatment)} />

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
