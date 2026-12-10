"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import type { TreatmentListItem } from "@/lib/treatments";
import { cn } from "@/lib/utils";

interface TreatmentChipsProps {
  label: string;
  blue: boolean;
  treatments: TreatmentListItem[];
  active: number;
  onChange: (index: number) => void;
}

// "IUI (Intrauterine Insemination)" → "IUI": chips stay short
const shortTitle = (title: string) => title.replace(/\s*\(.*\)\s*$/, "");

/**
 * Phones and tablets: the group's treatments as a row of chips just above the deck, so choosing one
 * never means scrolling back up. The chosen chip scrolls into view.
 */
export function TreatmentChips({ label, blue, treatments, active, onChange }: TreatmentChipsProps) {
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = row.current;
    const chip = box?.children[active] as HTMLElement | undefined;
    if (box && chip) box.scrollTo({ left: chip.offsetLeft - 24, behavior: "smooth" });
  }, [active]);

  // Left/right arrow keys move between the chips
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = (i + (e.key === "ArrowRight" ? 1 : treatments.length - 1)) % treatments.length;
    onChange(next);
    document.getElementById(`treatment-chip-${next}`)?.focus();
  }

  return (
    <div
      ref={row}
      role="tablist"
      aria-label={label}
      className="relative -mx-6 flex snap-x snap-mandatory scroll-px-6 gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
    >
      {treatments.map((t, i) => {
        const selected = active === i;
        return (
          <button
            key={t.id}
            id={`treatment-chip-${i}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls="treatment-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(i)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-3.5 text-sm font-semibold transition-colors",
              selected
                ? blue
                  ? "border-sky-2 bg-sky text-sky-ink"
                  : "border-blush-2 bg-blush text-rose"
                : "border-line bg-white text-ink"
            )}
          >
            <span className={cn("font-mono text-xs font-medium", blue ? "text-sky-ink" : "text-rose")}>
              {String(i + 1).padStart(2, "0")}
            </span>
            {shortTitle(t.title)}
          </button>
        );
      })}
    </div>
  );
}
