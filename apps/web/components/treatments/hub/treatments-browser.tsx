"use client";

import { useState } from "react";
import type { TreatmentListItem } from "@/lib/treatments";
import { GroupTabs } from "./group-tabs";
import { groupTreatments } from "./group-treatments";
import { TreatmentChips } from "./treatment-chips";
import { TreatmentDeck } from "./treatment-deck";
import { TreatmentList } from "./treatment-list";
import { useDeckWake } from "./use-deck-wake";

/**
 * The treatments hub: group tabs (For women / For men / Advanced), the chosen group's treatments
 * (a list on large screens, chips above the deck on phones) and the chosen treatment's photo deck.
 * The group comes from Admin → Treatments ("Group").
 */
export function TreatmentsBrowser({ treatments }: { treatments: TreatmentListItem[] }) {
  const groups = groupTreatments(treatments);
  const [groupIndex, setGroupIndex] = useState(0);
  const [pick, setPick] = useState(0);
  const wake = useDeckWake();
  const group = groups[Math.min(groupIndex, groups.length - 1)];
  const index = Math.min(pick, group.treatments.length - 1);

  function chooseGroup(i: number) {
    setGroupIndex(i);
    setPick(0);
    wake.wake();
  }
  function choose(i: number) {
    setPick(i);
    wake.wake();
  }
  function step(direction: 1 | -1) {
    const n = group.treatments.length;
    choose((index + direction + n) % n);
  }

  return (
    <>
      {groups.length > 1 && <GroupTabs groups={groups} active={groupIndex} onChange={chooseGroup} />}
      <div
        id="group-panel"
        role={groups.length > 1 ? "tabpanel" : undefined}
        aria-labelledby={groups.length > 1 ? `group-tab-${groupIndex}` : undefined}
        className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] lg:items-start lg:gap-16"
      >
        {/* Desktop: the heading starts a little below the top card's edge, and a longer list grows downward */}
        <div className="min-w-0 lg:pt-24">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{group.heading}</h2>
            <span className="shrink-0 text-[13px] text-mutedInk">
              {group.treatments.length} {group.treatments.length === 1 ? "treatment" : "treatments"}
            </span>
          </div>
          {/* key: a new group starts with its own "Show more" closed */}
          <TreatmentList
            key={group.key}
            label={group.heading}
            blue={group.blue}
            treatments={group.treatments}
            active={index}
            onChange={choose}
          />
          <TreatmentChips label={group.heading} blue={group.blue} treatments={group.treatments} active={index} onChange={choose} />
        </div>
        {/* Phones: cells that drift past the sides are clipped, so the page never scrolls sideways */}
        <div className="min-w-0 max-lg:overflow-x-clip">
          <TreatmentDeck
            treatments={group.treatments}
            index={index}
            groupLabel={group.label}
            blue={group.blue}
            wake={wake}
            onStep={step}
          />
        </div>
      </div>
    </>
  );
}
