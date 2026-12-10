import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { Reveal } from "@/components/common/reveal";
import { TreatmentsBrowser } from "@/components/treatments/hub/treatments-browser";
import { TreatmentsFallback } from "@/components/treatments/treatments-fallback";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section, SectionHeader } from "@/components/ui/section";
import { getTreatments, type TreatmentListItem } from "@/lib/treatments";

export const metadata: Metadata = {
  title: "Treatments",
  description:
    "Fertility treatments at Matsalya, explained step by step: who each may help and what to expect.",
};

export default async function TreatmentsPage() {
  let treatments: TreatmentListItem[] | null = null;
  try {
    treatments = await getTreatments();
  } catch (error) {
    console.error("Treatments hub is showing the static fallback:", error);
  }
  // Render the fallback fresh on every visit, so it's never cached for the hour
  if (!treatments) await connection();

  return (
    <>
      <Section tone="white" spacing="lg" className="td-wash">
        <Reveal>
          <SectionHeader
            as="h1"
            align="center"
            className="mb-3"
            eyebrow="Our treatments"
            title={
              <>
                Fertility treatments, <span className="text-rose">explained.</span>
              </>
            }
            description="Choose who the treatment is for, then pick a treatment to learn more."
          />
          <div className="mb-8 text-center">
            <Link href="/second-opinion" className={buttonVariants({ variant: "link" })}>
              Need a second opinion? →
            </Link>
          </div>
        </Reveal>
        <Reveal delay={150}>
          {!treatments ? (
            <TreatmentsFallback />
          ) : treatments.length > 0 ? (
            <TreatmentsBrowser treatments={treatments} />
          ) : (
            <EmptyState
              title="Treatment details are coming soon"
              description="Our team can talk you through the options in the meantime."
            />
          )}
        </Reveal>
      </Section>

      <ConsultationCta />
    </>
  );
}
