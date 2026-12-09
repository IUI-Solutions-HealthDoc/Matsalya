"use client";

import React, { useState } from "react";
import { ScrollReveal } from "@/components/common/scroll-reveal";

interface FAQItem {
  question: string;
  answer: string;
}

const faqs: FAQItem[] = [
  {
    question: "What should we bring to our first consultation?",
    answer:
      "Please bring any prior semen analysis sheets, hormone reports, ultrasound scans, or previous cycle summaries if you have had treatment elsewhere. If you are starting fresh, you do not need prior reports—our clinical team will guide you through basic baseline tests.",
  },
  {
    question: "How long does an IVF cycle typically take?",
    answer:
      "An active IVF cycle generally spans 2 to 3 weeks from the start of gentle ovarian stimulation until egg retrieval. Depending on your endometrial readiness, embryo transfer takes place in the same cycle or after a resting cycle for optimal implantation rates.",
  },
  {
    question: "Is our medical data and consultation kept private?",
    answer:
      "Yes, completely. Matsalya operates under strict confidentiality protocols. We conduct all consultations in private suites, and your medical data is never shared with third parties.",
  },
  {
    question: "Can we seek a second opinion after failed cycles elsewhere?",
    answer:
      "Yes, a significant proportion of couples visit us specifically for a calm, thorough second opinion. We review prior embryology sheets, stimulation dosages, and uterine factors to offer fresh, evidence-based recommendations.",
  },
  {
    question: "Are outcomes guaranteed?",
    answer:
      "No ethical fertility clinic can or should guarantee outcomes. In accordance with the ART Act and medical ethics, we never make false promises. Instead, we offer world-class laboratory standards, transparent clinical explanations, and honest guidance tailored to your specific age and medical indicators.",
  },
];

export function FAQChat() {
  // The first answer starts open; each answer closes only when its own question is clicked
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]));

  const toggle = (idx: number) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <div className="mx-auto max-w-[760px] space-y-4">
      {faqs.map((faq, idx) => {
        const isOpen = open.has(idx);
        const answerId = `faq-chat-answer-${idx}`;
        return (
          <ScrollReveal key={idx} variant="fade-up" delay={idx * 130} duration={650}>
            <div className="flex flex-col">
            {/* Question Bubble (Right Aligned like visitor text) */}
            <button
              type="button"
              onClick={() => toggle(idx)}
              aria-expanded={isOpen}
              aria-controls={answerId}
              className="self-end max-w-[85%] rounded-[20px] rounded-br-[6px] bg-rose px-5 py-3.5 text-left text-sm md:text-base font-semibold text-white shadow-sm hover:bg-rose-hover transition-colors flex items-center justify-between gap-4"
            >
              <span>{faq.question}</span>
              <span
                aria-hidden="true"
                className={`text-xs opacity-75 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
              >
                ▼
              </span>
            </button>

            {/* Answer Bubble (Left Aligned like clinic response). It grows from 0 to its full height
                and fades in, so the questions below glide down instead of jumping. */}
            <div
              id={answerId}
              inert={!isOpen}
              className={`grid transition-[grid-template-rows,opacity] duration-500 ease-in-out motion-reduce:transition-none ${
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <div
                  className={`mt-2 w-fit max-w-[88%] rounded-[20px] rounded-bl-[6px] bg-sky px-5 py-4 text-sm md:text-base text-ink leading-relaxed border border-sky-2 origin-top-left transition-transform duration-500 ease-in-out motion-reduce:transition-none ${
                    isOpen ? "translate-y-0 scale-100" : "-translate-y-1 scale-[0.98]"
                  }`}
                >
                  <span className="block text-xs font-bold text-sky-ink mb-1.5 uppercase tracking-wider">
                    Matsalya care team:
                  </span>
                  <p>{faq.answer}</p>
                </div>
              </div>
            </div>
          </div>
          </ScrollReveal>
        );
      })}
    </div>
  );
}

