import Link from "next/link";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { Reveal } from "@/components/common/reveal";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import type { TreatmentDetail } from "@/lib/treatments";
import { TreatmentImage } from "./treatment-image";
import { treatmentCrumbs } from "./treatment-json-ld";

export function TreatmentHero({ treatment }: { treatment: TreatmentDetail }) {
  const image = treatment.featured_media;
  const hasSteps = (treatment.process_steps?.length ?? 0) > 0;

  return (
    <Section tone="blush-fade">
      {/* Home › Treatments › this treatment (the same trail as the page's JSON-LD) */}
      <Breadcrumb crumbs={treatmentCrumbs(treatment)} />
      <div className="grid items-center gap-10 md:grid-cols-2">
        <Reveal className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">
            {treatment.title}
          </h1>
          {treatment.short_description && (
            <p className="mt-4 text-lg leading-relaxed text-mutedInk">
              {treatment.short_description}
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/contact" className={buttonVariants()}>
              Book Your Consultation
            </Link>
            {hasSteps && (
              <a href="#steps" className={buttonVariants({ variant: "outline", className: "rounded-full border-rose text-rose" })}>
                See the steps ↓
              </a>
            )}
          </div>
        </Reveal>
        {/* A soft pink shape sits just behind the image. No fade: it's the page's largest picture,
            and Google's speed score counts how soon it shows */}
        <div className="relative before:absolute before:inset-0 before:translate-x-3 before:translate-y-3 before:rounded-3xl before:bg-blush-2">
          <TreatmentImage
            image={image}
            alt={image?.alt_text ?? treatment.title}
            priority
            className="relative aspect-[3/2] w-full rounded-3xl border border-line"
          />
        </div>
      </div>
    </Section>
  );
}
