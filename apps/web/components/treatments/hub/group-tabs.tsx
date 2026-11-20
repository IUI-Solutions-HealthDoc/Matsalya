"use client";

import type { KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { GroupIcon } from "./group-icon";
import type { HubGroup } from "./group-treatments";

interface GroupTabsProps {
  groups: HubGroup[];
  active: number;
  onChange: (index: number) => void;
}

/** The group choice: soft cards with an icon and the group name. */
export function GroupTabs({ groups, active, onChange }: GroupTabsProps) {
  // Left/right arrow keys move between the groups
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = (i + (e.key === "ArrowRight" ? 1 : groups.length - 1)) % groups.length;
    onChange(next);
    document.getElementById(`group-tab-${next}`)?.focus();
  }

  return (
    <div role="tablist" aria-label="Who the treatment is for" className="mb-9 flex flex-wrap justify-center gap-3">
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
              "flex min-w-0 flex-1 basis-52 items-center gap-3 rounded-2xl border-[1.5px] bg-white py-3 pl-3 pr-5 text-left transition-colors sm:max-w-64",
              group.blue ? "hover:border-sky-2" : "hover:border-blush-2",
              selected &&
                (group.blue
                  ? "border-sky-2 bg-gradient-to-b from-sky to-white shadow-[0_14px_30px_-26px_rgb(63_111_149)]"
                  : "border-blush-2 bg-gradient-to-b from-blush to-white shadow-[0_14px_30px_-26px_rgb(143_58_98)]"),
              !selected && "border-line"
            )}
          >
            <span
              className={cn(
                "grid h-11 w-11 shrink-0 place-items-center rounded-xl",
                selected ? "bg-white" : group.blue ? "bg-sky" : "bg-blush",
                group.blue ? "text-sky-ink" : "text-rose"
              )}
            >
              <GroupIcon group={group.key} className="h-6 w-6" />
            </span>
            <b className="min-w-0 text-[15.5px] text-ink">{group.label}</b>
          </button>
        );
      })}
    </div>
  );
}
