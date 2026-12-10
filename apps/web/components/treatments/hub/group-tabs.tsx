"use client";

import type { KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import type { HubGroup } from "./group-treatments";

interface GroupTabsProps {
  groups: HubGroup[];
  active: number;
  onChange: (index: number) => void;
}

/**
 * The group choice: separate buttons with a dotted border, each in its group's colour
 * (blue for men, pink otherwise); the chosen one is filled and its dots turn dark.
 */
export function GroupTabs({ groups, active, onChange }: GroupTabsProps) {
  // Left/right arrow keys move between the groups
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = (i + (e.key === "ArrowRight" ? 1 : groups.length - 1)) % groups.length;
    onChange(next);
    document.getElementById(`group-tab-${next}`)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Who the treatment is for"
      className="mx-auto grid w-full max-w-xl auto-cols-fr grid-flow-col gap-2 sm:flex sm:w-auto sm:justify-center sm:gap-4"
    >
      {groups.map((group, i) => {
        const selected = active === i;
        return (
          <button
            key={group.key}
            id={`group-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls="group-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(i)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "min-h-11 min-w-0 rounded-full border-2 border-dotted px-4 text-sm font-semibold sm:text-[15px] transition-[color,background-color,border-color,transform] duration-300 hover:-translate-y-px motion-reduce:transition-none sm:min-w-[170px]",
              group.blue ? "hover:border-sky-ink" : "hover:border-rose",
              selected
                ? group.blue
                  ? "border-sky-ink bg-sky text-sky-ink"
                  : "border-rose bg-blush text-rose"
                : cn("bg-white text-ink/80", group.blue ? "border-[#A9C8E0]" : "border-[#E2A9C1]")
            )}
          >
            {group.tab}
          </button>
        );
      })}
    </div>
  );
}
