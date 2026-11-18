import React from "react";
import { FaqList } from "@/components/faqs/faq-list";
import type { FaqItem } from "@/lib/faqs";

const SECOND_OPINION_FAQS: FaqItem[] = [
  {
    id: "so-faq-1",
    question: "Will my current fertility clinic or doctor be notified?",
    answer:
      "No. Your consultation and report review with Matsalya are strictly confidential under medical privacy laws. We will never contact your current doctor or clinic without your explicit written instruction.",
    category: "second-opinion",
    order: 1,
    in_schema: true,
  },
  {
    id: "so-faq-2",
    question: "Will I have to repeat all my diagnostic blood tests and ultrasounds?",
    answer:
      "Not necessarily. We make every effort to utilize your existing valid reports and scans to minimize unnecessary emotional and financial burden. New tests are suggested only if critical clinical information is missing or outdated.",
    category: "second-opinion",
    order: 2,
    in_schema: true,
  },
  {
    id: "so-faq-3",
    question: "Can I do the second opinion consultation online if I live outside the area?",
    answer:
      "Yes. We offer secure telehealth video consultations for patients across India and internationally. You can securely upload your reports ahead of time for review prior to the call.",
    category: "second-opinion",
    order: 3,
    in_schema: true,
  },
  {
    id: "so-faq-4",
    question: "Is there any obligation to transfer my ongoing care to Matsalya?",
    answer:
      "Absolutely not. The primary objective of our second opinion service is to give you clarity, clinical transparency, and peace of mind so you can make informed decisions wherever you choose to continue treatment.",
    category: "second-opinion",
    order: 4,
    in_schema: true,
  },
];

export function SecondOpinionFaqs() {
  return (
    <section aria-labelledby="so-faq-heading" className="space-y-6 pt-2">
      <div>
        <span className="eyebrow block mb-1.5">Common Inquiries</span>
        <h2
          id="so-faq-heading"
          className="text-2xl sm:text-3xl font-bold text-ink tracking-tight"
        >
          Frequently Asked Questions
        </h2>
        <p className="mt-2 text-sm sm:text-base text-mutedInk leading-relaxed">
          Straightforward answers to the most common questions couples have when considering a second opinion.
        </p>
      </div>

        <FaqList faqs={SECOND_OPINION_FAQS} openFirst={true} frameless />
    </section>
  );
}
