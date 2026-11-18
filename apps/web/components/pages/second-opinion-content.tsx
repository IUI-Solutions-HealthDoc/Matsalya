import { Breadcrumb } from "@/components/common/breadcrumb";
import { JsonLd } from "@/components/common/json-ld";
import { EnquiryModal } from "@/components/common/enquiry-modal";
import { StepTimeline } from "@/components/common/step-timeline";
import { FaqList } from "@/components/faqs/faq-list";
import { buttonVariants } from "@/components/ui/button";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section } from "@/components/ui/section";
import { getSecondOpinionFaqs } from "@/lib/faqs";
import { breadcrumbList, faqPage, type Crumb } from "@/lib/json-ld";
import type { PageData } from "@/lib/pages";
import { SecondOpinionReasons } from "./second-opinion-reasons";

const CRUMBS: Crumb[] = [["Second Opinion", "/second-opinion"]];
const HEADING = "text-2xl font-bold tracking-tight text-ink sm:text-3xl";

// Shown until the admin publishes steps (Admin → Pages → Second Opinion), so the section is never empty
const DEFAULT_STEPS = [
  {
    title: "Send a request",
    description:
      "Our team calls you to understand your history and tells you which reports to keep ready, such as past cycle sheets and recent hormone tests.",
  },
  { title: "We review your records", description: "Our doctors and embryologists go through your past cycles and reports." },
  { title: "One-to-one consultation", description: "In person or by video: your options and a clear next step." },
];

/**
 * The Second Opinion page. Used by /second-opinion and its admin preview.
 * The admin edits the title, text and steps (Admin → Pages) and the questions (Admin → FAQs).
 * With no published steps the default steps show; with no published questions that section is hidden.
 */
export async function SecondOpinionContent({ page }: { page: PageData }) {
  const faqs = await getSecondOpinionFaqs().catch(() => []); // the page still works without them
  const published = page.sections?.steps ?? [];
  const steps = published.length > 0 ? published : DEFAULT_STEPS;
  const faqLd = faqPage(faqs);

  return (
    <>
      <JsonLd graph={faqLd ? [breadcrumbList(CRUMBS), faqLd] : [breadcrumbList(CRUMBS)]} />

      <Section tone="sky-fade">
        <Breadcrumb crumbs={CRUMBS} />
        <div className="max-w-3xl">
          <span className="eyebrow mb-3 block text-sky-ink">Second opinion</span>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">{page.title}</h1>
          {page.body && <RichTextRenderer content={page.body} className="mt-4" />}
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#request-review" className={buttonVariants()}>
              Request a review
            </a>
            {steps.length > 0 && (
              <a href="#how-it-works" className={buttonVariants({ variant: "outline", className: "rounded-full border-sky-ink text-sky-ink" })}>
                How it works ↓
              </a>
            )}
          </div>
        </div>
      </Section>

      <Section className="pt-4 sm:pt-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
          <SecondOpinionReasons />
          {steps.length > 0 && (
            <section id="how-it-works" aria-labelledby="steps-heading" className="min-w-0 scroll-mt-20 rounded-2xl bg-gradient-to-br from-sky to-blush p-5 sm:p-8">
              <h2 id="steps-heading" className={`${HEADING} mb-6`}>How it works</h2>
              <StepTimeline steps={steps} tone="sky" />
            </section>
          )}
        </div>

        {faqs.length > 0 && (
          <section aria-labelledby="questions-heading" className="mt-16 max-w-3xl">
            <h2 id="questions-heading" className={`${HEADING} mb-6`}>Questions about second opinions</h2>
            <FaqList faqs={faqs} openFirst frameless />
          </section>
        )}
      </Section>

      {/* Same blue-to-pink band as the booking band on the treatment pages (ConsultationCta) */}
      <Section
        tone="sky"
        id="request-review"
        className="scroll-mt-20 bg-gradient-to-br from-sky/60 via-blush/40 to-rose-50/40 border-b-0 pb-16 sm:pb-20"
      >
        <div className="mx-auto max-w-xl text-center">
          <h2 className={HEADING}>Ready for a fresh look at your case?</h2>
          <p className="mt-3 text-mutedInk">Send your details and we&apos;ll call you to take it from there.</p>
          <a href="#request-review" className={buttonVariants({ className: "mt-8" })}>
            Request a review
          </a>
        </div>
      </Section>
      <EnquiryModal
        hash="#request-review"
        source="second-opinion"
        eyebrow="Case Review"
        title="Request a Case Review"
        description="Leave your contact details and our clinical coordination team will phone you to discuss your case history."
      >
        <div className="mt-3 pt-2.5 border-t border-line/60 text-center">
          <p className="text-[11px] text-mutedInk leading-tight">
            DPDP Act Compliant • Encrypted &amp; Strictly Confidential • We never contact your current clinic without consent.
          </p>
        </div>
      </EnquiryModal>
    </>
  );
}
