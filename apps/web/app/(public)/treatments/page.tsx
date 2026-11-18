import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { TreatmentCard } from "@/components/treatments/treatment-card";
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
      <Section tone="white" spacing="lg">
        <SectionHeader
          as="h1"
          eyebrow="Evidence-Based Care"
          title="Treatments & Clinical Solutions"
          description="Each treatment explained: who it may help and what the process involves."
          action={
            <Link href="/second-opinion" className={buttonVariants({ variant: "link" })}>
              Need a second opinion? →
            </Link>
          }
        />
        {!treatments ? (
          <TreatmentsFallback />
        ) : treatments.length > 0 ? (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {treatments.map((treatment, i) => (
              <li key={treatment.id}>
                <TreatmentCard treatment={treatment} tone={i % 2 ? "blue" : "pink"} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Treatment details are coming soon"
            description="Our team can talk you through the options in the meantime."
          />
        )}
      </Section>

      <ConsultationCta />
    </>
  );
}
