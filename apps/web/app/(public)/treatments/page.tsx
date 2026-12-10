import type { Metadata } from "next";
import { connection } from "next/server";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { Reveal } from "@/components/common/reveal";
import { TreatmentsBrowser } from "@/components/treatments/hub/treatments-browser";
import { TreatmentsHero } from "@/components/treatments/hub/treatments-hero";
import { TreatmentsFallback } from "@/components/treatments/treatments-fallback";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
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
          {treatments && treatments.length > 0 ? (
            <TreatmentsBrowser treatments={treatments} />
          ) : (
            <>
              <TreatmentsHero />
              {treatments ? (
                <EmptyState
                  title="Treatment details are coming soon"
                  description="Our team can talk you through the options in the meantime."
                />
              ) : (
                <TreatmentsFallback />
              )}
            </>
          )}
        </Reveal>
      </Section>

      <ConsultationCta />
    </>
  );
}
