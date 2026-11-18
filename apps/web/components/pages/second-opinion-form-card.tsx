import { EnquiryForm } from "@/components/enquiry-form";

/** The case review form card, as designed by the clinic team: text, fields and footer unchanged. */
export function SecondOpinionFormCard() {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-lg">
      <div className="mb-3">
        <span className="eyebrow block mb-0.5 text-[11px]">Case Review</span>
        <h2 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">Request a Case Review</h2>
        <p className="mt-1 text-xs text-mutedInk leading-snug">
          Leave your contact details and our clinical coordination team will phone you to discuss your case history.
        </p>
      </div>

      <EnquiryForm source="second-opinion" compact />

      <div className="mt-3 pt-2.5 border-t border-line/60 text-center">
        <p className="text-[11px] text-mutedInk leading-tight">
          DPDP Act Compliant • Encrypted &amp; Strictly Confidential • We never contact your current clinic without consent.
        </p>
      </div>
    </div>
  );
}
