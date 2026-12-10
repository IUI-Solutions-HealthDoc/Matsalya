"use client";

import { useState, type KeyboardEvent } from "react";
import type { FaqItem } from "@/lib/faqs";
import { Reveal } from "@/components/common/reveal";
import { cn } from "@/lib/utils";
import { SoFaqPicker } from "./so-faq-picker";
import { Knob } from "./so-knob";
import { ReasonsPanel, StepsPanel, TabIntro } from "./so-tab-panels";

/** Three tabs: Is this for you? · How it works · Questions (hidden while no questions are published). */
export function SoTabs({ faqs }: { faqs: FaqItem[] }) {
  const tabs = [
    { label: "Is this for you?", panel: <ReasonsPanel /> },
    { label: "How it works", panel: <StepsPanel /> },
    ...(faqs.length > 0
      ? [
          {
            label: "Questions",
            panel: (
              <div className="grid gap-6">
                <TabIntro
                  eyebrow="Questions"
                  title="Questions about"
                  accent="second opinions."
                  text="Can't find your answer? Ask us when we call."
                />
                <SoFaqPicker faqs={faqs} />
              </div>
            ),
          },
        ]
      : []),
  ];
  const [active, setActive] = useState(0);

  // Left/right arrow keys move between the tabs
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    setActive(next);
    document.getElementById(`so-tab-${next}`)?.focus();
  }

  return (
    <section className="container mx-auto max-w-[1120px] px-6 pb-14 pt-4 sm:pb-16 sm:pt-6">
      {/* The tab buttons fade in here; each panel brings in its own parts (so-tab-panels.tsx) */}
      <Reveal>
        <div role="tablist" aria-label="Second opinion" className="flex flex-wrap gap-x-10 gap-y-3">
          {tabs.map((tab, i) => (
            <button
              key={tab.label}
              id={`so-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={active === i}
              aria-controls="so-tab-panel"
              tabIndex={active === i ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={(e) => onKey(e, i)}
              // A puzzle-piece tab: pink and blue in turn, filled when chosen
              className={cn(
                "relative min-h-10 rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-300",
                active === i
                  ? i % 2 ? "bg-sky-ink text-white" : "bg-rose text-white"
                  : i % 2 ? "bg-sky-2 text-sky-ink hover:bg-[#C9DEEE]" : "bg-blush-2 text-rose hover:bg-[#F2CFDD]"
              )}
            >
              <Knob side="right" />
              <span className="relative">{tab.label}</span>
            </button>
          ))}
        </div>
      </Reveal>
      <div id="so-tab-panel" role="tabpanel" aria-labelledby={`so-tab-${active}`} className="min-h-80 pt-10">
        {tabs[active].panel}
      </div>
    </section>
  );
}
