import { ConsultationCta } from "@/components/common/consultation-cta";
import { Reveal } from "@/components/common/reveal";
import { FaqList } from "@/components/faqs/faq-list";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section, SectionHeader } from "@/components/ui/section";
import type { FaqItem, TreatmentDetail } from "@/lib/treatments";
import { OtherTreatments } from "./other-treatments";
import { ProcessSteps } from "./process-steps";
import { TreatmentHero } from "./treatment-hero";
import { WhoItsFor } from "./who-its-for";
/** A treatment's page content. Used by the public page and the admin preview, so they always match. */
export function TreatmentArticle({ treatment, faqs }: { treatment: TreatmentDetail; faqs: FaqItem[] }) {
  const bodyContent = treatment.body?.content;
  const hasBody = Array.isArray(bodyContent) && bodyContent.length > 0;

  return (
    <>
      <TreatmentHero treatment={treatment} />

      {hasBody && (
        <Section>
          <Reveal className="max-w-3xl">
            <SectionHeader title="Overview" />
            <RichTextRenderer content={treatment.body} />
          </Reveal>
        </Section>
      )}

      <WhoItsFor items={treatment.who_its_for} />
      <ProcessSteps steps={treatment.process_steps} />

      {faqs.length > 0 && (
        <Section>
          <Reveal>
            <SectionHeader title={`Questions about ${treatment.title}`} />
            <FaqList faqs={faqs} />
          </Reveal>
        </Section>
      )}

      <OtherTreatments currentId={treatment.id} />

      <ConsultationCta
        title={`Thinking about ${treatment.title}?`}
        description="Send us a request and our team will call you back to talk it through and answer your questions."
      />
    </>
  );
}
