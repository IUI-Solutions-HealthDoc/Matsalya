"use client";

import React, { useState } from "react";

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
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <div className="mx-auto max-w-[760px] space-y-4">
      {faqs.map((faq, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={idx} className="flex flex-col space-y-2">
            {/* Question Bubble (Right Aligned like visitor text) */}
            <button
              type="button"
              onClick={() => toggle(idx)}
              className="self-end max-w-[85%] rounded-[20px] rounded-br-[6px] bg-rose px-5 py-3.5 text-left text-sm md:text-base font-semibold text-white shadow-sm hover:bg-rose-hover transition-colors flex items-center justify-between gap-4"
            >
              <span>{faq.question}</span>
              <span className="text-xs opacity-75">{isOpen ? "▲" : "▼"}</span>
            </button>

            {/* Answer Bubble (Left Aligned like clinic response) */}
            {isOpen && (
              <div className="self-start max-w-[88%] rounded-[20px] rounded-bl-[6px] bg-sky px-5 py-4 text-sm md:text-base text-ink leading-relaxed border border-sky-2 animate-in fade-in zoom-in-95 duration-150">
                <span className="block text-xs font-bold text-sky-ink mb-1.5 uppercase tracking-wider">
                  Clinical Care Team:
                </span>
                <p>{faq.answer}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

