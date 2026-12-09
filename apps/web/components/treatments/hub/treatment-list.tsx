"use client";

import { useState, type KeyboardEvent } from "react";
import { Reveal } from "@/components/common/reveal";
import type { TreatmentListItem } from "@/lib/treatments";
import { cn } from "@/lib/utils";

const SHOW = 5; // treatments listed before "Show more"

interface TreatmentListProps {
  heading: string;
  blue: boolean;
  treatments: TreatmentListItem[];
  active: number;
  onChange: (index: number) => void;
}

/** The group's numbered treatments; the chosen one is highlighted. Long lists open with "Show more". */
export function TreatmentList({ heading, blue, treatments, active, onChange }: TreatmentListProps) {
  const [open, setOpen] = useState(false);
  const hidden = treatments.length - SHOW;
  const shown = open ? treatments : treatments.slice(0, SHOW);

  function toggle() {
    // "Show fewer" would hide the chosen treatment: choose the first instead, so the list
    // always highlights the treatment in the panel (and keyboard users can reach it)
    if (open && active >= SHOW) onChange(0);
    setOpen(!open);
  }

  // Up/down arrow keys move through the shown treatments
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const next = (i + (e.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length;
    onChange(next);
    document.getElementById(`treatment-${next}`)?.focus();
  }

  return (
    <div className="min-w-0">
      <h2 className="flex items-center gap-3.5 text-2xl font-bold tracking-tight text-ink">
        {heading}
        <span aria-hidden="true" className={cn("h-0.5 w-16 rounded-full opacity-50", blue ? "bg-sky-ink" : "bg-rose")} />
      </h2>
      <p className="mb-4 mt-1.5 text-mutedInk">Select a treatment to know more.</p>

      <ul role="tablist" aria-orientation="vertical" aria-label={heading} className="grid gap-1">
        {shown.map((treatment, i) => {
          const selected = active === i;
          return (
            // Layout only: screen readers go straight from the tab list to its tabs
            <li key={treatment.id} role="presentation">
              {/* One after another; a new group (or "Show more") brings its own in again */}
              <Reveal delay={150 + (i % SHOW) * 80}>
                <button
                  id={`treatment-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="treatment-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => onChange(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={cn(
                    "grid min-h-12 w-full grid-cols-[34px_1fr_auto] items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-[15.5px] font-semibold transition-colors",
                    selected
                      ? blue
                        ? "border-sky-2 bg-sky text-sky-ink"
                        : "border-blush-2 bg-blush text-rose"
                      : "border-transparent text-ink hover:bg-blush/40"
                  )}
                >
                  <span className={cn("font-mono text-[12.5px] font-medium", blue ? "text-sky-ink" : "text-rose")}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {treatment.title}
                  <span aria-hidden="true" className={cn("text-xl leading-none", selected ? "" : "text-mutedInk")}>
                    ›
                  </span>
                </button>
              </Reveal>
            </li>
          );
        })}
      </ul>

      {hidden > 0 && (
        <button
          type="button"
          aria-expanded={open}
          onClick={toggle}
          className={cn(
            "mt-2.5 inline-flex min-h-10 items-center rounded-full border-[1.5px] bg-white px-4 text-sm font-semibold transition-colors",
            blue ? "border-sky-2 text-sky-ink hover:bg-sky" : "border-blush-2 text-rose hover:bg-blush"
          )}
        >
          {open ? "Show fewer ↑" : `Show ${hidden} more ↓`}
        </button>
      )}
    </div>
  );
}
