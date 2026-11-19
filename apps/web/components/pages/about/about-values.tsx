"use client";

import { useState, type KeyboardEvent } from "react";
import { Section, SectionHeader } from "@/components/ui/section";
import { cn } from "@/lib/utils";

const VALUES = [
  {
    title: "We listen first",
    text: "Every fertility story is different. Your first visit is a conversation: we hear what you've been through and look at any past reports before suggesting anything.",
  },
  {
    title: "Honest chances",
    text: "We explain your realistic chances of success in plain words. No false promises, and no pressure to start treatment.",
  },
  {
    title: "Clear costs",
    text: "You get a written cost estimate before treatment begins, so there are no surprises along the way.",
  },
  {
    title: "Complete privacy",
    text: "Your records and your story stay private. Consultations happen in private rooms, and nothing is shared without your consent.",
  },
];

/** "What we stand for": four pill tabs (like the homepage journey chooser), each showing one value. */
export function AboutValues() {
  const [active, setActive] = useState(0);

  // Left/right arrow keys move between the tabs
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = (i + (e.key === "ArrowRight" ? 1 : VALUES.length - 1)) % VALUES.length;
    setActive(next);
    document.getElementById(`value-tab-${next}`)?.focus();
  }

  return (
    <Section tone="sky" id="values" className="scroll-mt-20">
      <SectionHeader
        align="center"
        eyebrow="What we stand for"
        title={
          <>
            Four things you can <span className="text-rose">count on.</span>
          </>
        }
      />
      <div role="tablist" aria-label="Our values" className="-mt-4 flex flex-wrap justify-center gap-2">
        {VALUES.map((value, i) => (
          <button
            key={value.title}
            id={`value-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={active === i}
            aria-controls="value-panel"
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "flex min-h-10 items-center gap-2 rounded-full border py-1 pl-1.5 pr-4 text-sm font-semibold transition-colors",
              active === i ? "border-rose bg-rose text-white" : "border-line bg-white text-ink hover:border-rose/40"
            )}
          >
            <span
              className={cn(
                "grid h-7 w-7 place-items-center rounded-full text-xs",
                active === i ? "bg-white text-rose" : "bg-blush text-rose"
              )}
              aria-hidden="true"
            >
              {i + 1}
            </span>
            {value.title}
          </button>
        ))}
      </div>
      <div id="value-panel" role="tabpanel" aria-labelledby={`value-tab-${active}`} className="mx-auto mt-8 min-h-28 max-w-[680px] text-center">
        {/* A new key replays the fade-in when the tab changes */}
        <div key={active} className="animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
          <h3 className="text-xl font-bold text-ink">{VALUES[active].title}</h3>
          <p className="mt-2 text-lg leading-relaxed text-mutedInk">{VALUES[active].text}</p>
        </div>
      </div>
    </Section>
  );
}
