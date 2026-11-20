"use client";

import { useState, type KeyboardEvent } from "react";
import type { FaqItem } from "@/lib/faqs";
import { cn } from "@/lib/utils";

/** The questions listed on the left; the chosen one's answer in a soft panel on the right. */
export function SoFaqPicker({ faqs }: { faqs: FaqItem[] }) {
  const [active, setActive] = useState(0);
  const faq = faqs[active];

  // Up/down arrow keys move through the questions
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const next = (i + (e.key === "ArrowDown" ? 1 : faqs.length - 1)) % faqs.length;
    setActive(next);
    document.getElementById(`so-q-${next}`)?.focus();
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[1fr_1.1fr] md:gap-8">
      <div role="tablist" aria-orientation="vertical" aria-label="Questions" className="grid gap-1.5">
        {faqs.map((item, i) => (
          <button
            key={item.id}
            id={`so-q-${i}`}
            type="button"
            role="tab"
            aria-selected={active === i}
            aria-controls="so-answer"
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "flex min-h-12 items-center gap-3 rounded-xl px-3.5 py-3 text-left text-[15.5px] font-semibold text-ink transition-colors",
              active === i ? (i % 2 ? "bg-sky" : "bg-blush") : "hover:bg-blush/50"
            )}
          >
            <span className={cn("w-6 shrink-0 font-mono text-[12.5px]", i % 2 ? "text-sky-ink" : "text-rose")}>
              {String(i + 1).padStart(2, "0")}
            </span>
            {item.question}
          </button>
        ))}
      </div>

      <div
        id="so-answer"
        role="tabpanel"
        aria-labelledby={`so-q-${active}`}
        className="min-h-48 rounded-3xl bg-gradient-to-br from-sky via-[#F6F0F4] to-blush p-6 sm:p-7 md:sticky md:top-24"
      >
        {/* A new key replays the fade-in when the question changes */}
        <div key={active} className="animate-in fade-in slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
          <h3 className="text-xl font-bold text-ink">{faq.question}</h3>
          <p className="mt-3 whitespace-pre-line text-[17px] leading-relaxed text-ink">{faq.answer}</p>
        </div>
      </div>
    </div>
  );
}
