import type { Metadata } from "next";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { EnquiryModal } from "@/components/common/enquiry-modal";
import { JsonLd } from "@/components/common/json-ld";
import { Reveal } from "@/components/common/reveal";
import { FaqBrowser } from "@/components/faqs/faq-browser";
import { buttonVariants } from "@/components/ui/button";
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

// Blue-to-pink at the top, fading into white so there's no hard edge above the questions
const TOP_FADE =
  "bg-no-repeat bg-[length:100%_28rem] bg-[image:linear-gradient(180deg,transparent_35%,theme(colors.white)_100%),linear-gradient(135deg,theme(colors.sky.DEFAULT),theme(colors.blush.DEFAULT))]";

export default async function FaqsPage() {
  const [faqs, settings] = await Promise.all([loadOrDefer(getGlobalFaqs()), getSiteSettings()]);
  const faqLd = faqPage(faqs);

  return (
    <>
      {faqLd && <JsonLd graph={[faqLd]} />}
      <Section spacing="lg" className={TOP_FADE}>
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <SectionHeader
              as="h1"
              align="center"
              eyebrow="Your Questions Answered"
              title="Frequently Asked Questions"
              description="Clear answers to the questions we hear most. For anything about your own situation, our team is happy to talk."
              className="mb-8"
            />
          </Reveal>
          {/* The questions fade in as one: opening and closing answers stays calm */}
          <Reveal delay={150}>
            {faqs.length > 0 ? (
              <FaqBrowser faqs={faqs} />
            ) : (
              <EmptyState title="FAQs are coming soon" description="Our team can answer your questions in the meantime." />
            )}
          </Reveal>

          <Reveal className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 shadow-[0_6px_20px_rgba(63,111,149,0.08)] sm:p-6">
            <div className="min-w-0">
              <p className="font-bold text-ink">Can&apos;t find your answer?</p>
              <p className="text-sm text-mutedInk">
                Call us on{" "}
                <a href={formatPhoneHref(settings.phone)} className="font-semibold text-sky-ink hover:underline">
                  {settings.phone}
                </a>{" "}
                or send our team a question.
              </p>
            </div>
            <a href="#ask-our-team" className={buttonVariants()}>
              Ask our team
            </a>
          </Reveal>
        </div>
      </Section>

      <EnquiryModal
        hash="#ask-our-team"
        source="faqs"
        eyebrow="Your question"
        title="Ask our team"
        description="Leave your details and your question, and our team will call you back."
      />
      <ConsultationCta title="Still have questions?" />
    </>
  );
}
