"use client";

import { useState } from "react";
import type { TreatmentListItem } from "@/lib/treatments";
import { GroupTabs } from "./group-tabs";
import { TreatmentList } from "./treatment-list";
import { TreatmentPanel } from "./treatment-panel";
import { groupTreatments } from "./group-treatments";

/**
 * The treatments hub: group tabs (For women / For men / Advanced), the chosen group's numbered list,
 * and a panel for the chosen treatment. The group comes from Admin → Treatments ("Group").
 */
export function TreatmentsBrowser({ treatments }: { treatments: TreatmentListItem[] }) {
  const groups = groupTreatments(treatments);
  const [groupIndex, setGroupIndex] = useState(0);
  const [pick, setPick] = useState(0);
  const group = groups[Math.min(groupIndex, groups.length - 1)];
  const treatment = group.treatments[Math.min(pick, group.treatments.length - 1)];

  function chooseGroup(i: number) {
    setGroupIndex(i);
    setPick(0);
  }

  return (
    <>
      {groups.length > 1 && <GroupTabs groups={groups} active={groupIndex} onChange={chooseGroup} />}
      <div
        id="group-panel"
        role={groups.length > 1 ? "tabpanel" : undefined}
        aria-labelledby={groups.length > 1 ? `group-tab-${groupIndex}` : undefined}
        className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1fr_1.6fr]"
      >
        {/* key: a new group starts with its own "Show more" closed */}
        <TreatmentList
          key={group.key}
          heading={group.heading}
          blue={group.blue}
          treatments={group.treatments}
          active={pick}
          onChange={setPick}
        />
        <div className="-order-1 lg:order-none">
          <TreatmentPanel treatment={treatment} groupLabel={group.label} blue={group.blue} />
        </div>
      </div>
    </>
  );
}
