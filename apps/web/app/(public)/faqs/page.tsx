import type { Metadata } from "next";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { FaqGroups } from "@/components/faqs/faq-groups";
import { EmptyState } from "@/components/ui/empty-state";
import { Section, SectionHeader } from "@/components/ui/section";
import { loadOrDefer } from "@/lib/cache";
import { getGlobalFaqs } from "@/lib/faqs";
import { faqPage } from "@/lib/json-ld";
import { formatPhoneHref, getSiteSettings } from "@/lib/site";

export const metadata: Metadata = {
  title: "FAQs",
  description: "Answers to common questions about fertility treatment and care at Matsalya.",
};

export default async function FaqsPage() {
  const [faqs, settings] = await Promise.all([loadOrDefer(getGlobalFaqs()), getSiteSettings()]);
  const faqLd = faqPage(faqs);

  return (
    <>
      {faqLd && <JsonLd graph={[faqLd]} />}
      <Section spacing="lg">
        <div className="mx-auto max-w-3xl">
          <SectionHeader
            as="h1"
            align="center"
            eyebrow="Your Questions Answered"
            title="Frequently Asked Questions"
            description="Clear answers to the questions we hear most. For anything about your own situation, our team is happy to talk."
          />
          {faqs.length > 0 ? (
            <>
              <FaqGroups faqs={faqs} />
              <p className="mt-10 text-center text-mutedInk">
                Can&apos;t find your answer? Call us on{" "}
                <a href={formatPhoneHref(settings.phone)} className="font-semibold text-rose hover:underline">
                  {settings.phone}
                </a>{" "}
                or send us a request below.
              </p>
            </>
          ) : (
            <EmptyState
              title="FAQs are coming soon"
              description="Our team can answer your questions in the meantime."
            />
          )}
        </div>
      </Section>

      <ConsultationCta title="Still have questions?" />
    </>
  );
}
