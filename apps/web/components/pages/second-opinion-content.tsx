import { JsonLd } from "@/components/common/json-ld";
import { EnquiryModal } from "@/components/common/enquiry-modal";
import { Reveal } from "@/components/common/reveal";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { getSecondOpinionFaqs } from "@/lib/faqs";
import { breadcrumbList, faqPage, type Crumb } from "@/lib/json-ld";
import { SoHero } from "./second-opinion/so-hero";
import { SoReassurances } from "./second-opinion/so-reassurances";
import { SoTabs } from "./second-opinion/so-tabs";

const CRUMBS: Crumb[] = [["Second Opinion", "/second-opinion"]];

/**
 * The Second Opinion page. Used by /second-opinion and its admin preview.
 * The text, situations and steps are written in these components; the admin edits only the questions
 * (Admin → FAQs) and the search engine details (Admin → Pages). With no published questions, that tab is hidden.
 */
export async function SecondOpinionContent() {
  const faqs = await getSecondOpinionFaqs().catch(() => []); // the page still works without them
  const faqLd = faqPage(faqs);

  return (
    <>
      <JsonLd graph={faqLd ? [breadcrumbList(CRUMBS), faqLd] : [breadcrumbList(CRUMBS)]} />
      <SoHero />
      <SoTabs faqs={faqs} />
      <SoReassurances />

      {/* Seamless theme gradient matching ConsultationCta that flows directly into the footer */}
      <Section
        tone="white"
        id="request-review"
        className="scroll-mt-20 border-0 bg-gradient-to-b from-sky-50/50 via-blush/30 to-rose-50/40 pb-16 sm:pb-20"
      >
        <Reveal className="mx-auto max-w-xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Ready for a fresh look at <span className="text-rose">your case?</span>
          </h2>
          <p className="mt-3 text-mutedInk">Send your details and we&apos;ll call you to take it from there.</p>
          <a href="#request-review" className={buttonVariants({ className: "mt-8" })}>
            Request a review
          </a>
        </Reveal>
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
