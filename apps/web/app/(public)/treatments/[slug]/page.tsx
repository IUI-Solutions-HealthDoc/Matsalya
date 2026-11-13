import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { FaqList } from "@/components/faqs/faq-list";
import { ProcessSteps } from "@/components/treatments/process-steps";
import { TreatmentHero } from "@/components/treatments/treatment-hero";
import { TreatmentJsonLd } from "@/components/treatments/treatment-json-ld";
import { WhoItsFor } from "@/components/treatments/who-its-for";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section, SectionHeader } from "@/components/ui/section";
import { getTreatment, getTreatmentFaqs } from "@/lib/treatments";

interface TreatmentPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: TreatmentPageProps): Promise<Metadata> {
  // If the API is down, skip the title quietly: the page itself then shows error.tsx
  const treatment = await getTreatment((await params).slug).catch(() => null);
  if (!treatment) return {}; // the 404 and error pages have their own titles

  return {
    // meta_title is a complete title, so skip the " | Matsalya IVF Hospital" template
    title: treatment.meta_title ? { absolute: treatment.meta_title } : treatment.title,
    description: treatment.meta_description ?? treatment.short_description ?? undefined,
  };
}

export default async function TreatmentPage({ params }: TreatmentPageProps) {
  const { slug } = await params;
  const [treatment, faqs] = await Promise.all([getTreatment(slug), getTreatmentFaqs(slug)]);
  if (!treatment) notFound();

  const bodyContent = treatment.body?.content;
  const hasBody = Array.isArray(bodyContent) && bodyContent.length > 0;

  return (
    <>
      <TreatmentJsonLd treatment={treatment} faqs={faqs} />
      <TreatmentHero treatment={treatment} />

      {hasBody && (
        <Section>
          <div className="max-w-3xl">
            <SectionHeader title="Overview" />
            <RichTextRenderer content={treatment.body} />
          </div>
        </Section>
      )}

      <WhoItsFor items={treatment.who_its_for} />
      <ProcessSteps steps={treatment.process_steps} />

      {faqs.length > 0 && (
        <Section>
          <SectionHeader title={`Questions about ${treatment.title}`} />
          <FaqList faqs={faqs} />
        </Section>
      )}

      <ConsultationCta
        title={`Thinking about ${treatment.title}?`}
        description="Send us a request and our team will call you back to talk it through and answer your questions."
      />
    </>
  );
}
