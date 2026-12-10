"use client";

import { useState, type KeyboardEvent } from "react";
import type { TreatmentListItem } from "@/lib/treatments";
import { cn } from "@/lib/utils";

const SHOW = 6; // treatments listed before "Show more"

interface TreatmentListProps {
  label: string;
  blue: boolean;
  treatments: TreatmentListItem[];
  active: number;
  onChange: (index: number) => void;
}

/**
 * Large screens: the group's numbered treatments; the chosen one is highlighted.
 * "Show more" glides the extra rows open (the row height animates through the grid), each fading in
 * a moment after the one above. Phones use TreatmentChips instead.
 */
export function TreatmentList({ label, blue, treatments, active, onChange }: TreatmentListProps) {
  const [open, setOpen] = useState(false);
  const extra = treatments.length - SHOW;
  const visible = open ? treatments.length : Math.min(SHOW, treatments.length);

  function toggle() {
    // "Show fewer" would hide the chosen treatment: choose the first instead
    if (open && active >= SHOW) onChange(0);
    setOpen(!open);
  }

  // Up/down arrow keys move through the visible treatments
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const next = (i + (e.key === "ArrowDown" ? 1 : visible - 1)) % visible;
    onChange(next);
    document.getElementById(`treatment-${next}`)?.focus();
  }

  const row = (treatment: TreatmentListItem, i: number) => {
    const selected = active === i;
    return (
      <button
        key={treatment.id}
        id={`treatment-${i}`}
        type="button"
        role="tab"
        aria-selected={selected}
        aria-controls="treatment-panel"
        tabIndex={selected ? 0 : -1}
        onClick={() => onChange(i)}
        onKeyDown={(e) => onKey(e, i)}
        className={cn(
          "grid min-h-12 w-full grid-cols-[30px_1fr_auto] items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-[15.5px] font-semibold transition duration-300 hover:translate-x-1 motion-reduce:transition-none",
          selected
            ? blue
              ? "border-sky-2 bg-sky text-sky-ink"
              : "border-blush-2 bg-blush text-rose"
            : "border-transparent text-ink"
        )}
      >
        <span className={cn("font-mono text-xs font-medium", blue ? "text-sky-ink" : "text-rose")}>
          {String(i + 1).padStart(2, "0")}
        </span>
        {treatment.title}
        <span aria-hidden="true" className={cn("text-xl leading-none", !selected && "text-mutedInk")}>
          ›
        </span>
      </button>
    );
  };

  return (
    <div className="hidden min-w-0 lg:block">
      <div role="tablist" aria-orientation="vertical" aria-label={label} className="grid gap-1">
        {treatments.slice(0, SHOW).map(row)}
        {extra > 0 && (
          // Closed: zero height and out of reach (inert); open: full height
          <div
            inert={!open}
            className={cn(
              "grid transition-[grid-template-rows] duration-500 ease-out motion-reduce:transition-none",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
            )}
          >
            <div className="grid min-h-0 gap-1 overflow-hidden">
              {treatments.slice(SHOW).map((t, j) => (
                <div
                  key={t.id}
                  style={{ transitionDelay: open ? `${120 + j * 70}ms` : "0ms" }}
                  className={cn(
                    "transition duration-500 ease-out motion-reduce:transition-none",
                    open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
                  )}
                >
                  {row(t, SHOW + j)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {extra > 0 && (
        <button
          type="button"
          aria-expanded={open}
          onClick={toggle}
          className={cn(
            "mt-2.5 inline-flex min-h-10 items-center rounded-full border-[1.5px] bg-white px-4 text-sm font-semibold transition-colors",
            blue ? "border-sky-2 text-sky-ink hover:bg-sky" : "border-blush-2 text-rose hover:bg-blush"
          )}
        >
          {open ? "Show fewer ↑" : `Show ${extra} more ↓`}
        </button>
      )}
    </div>
  );
}
