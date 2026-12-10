import type { ReactNode } from "react";
import { SectionHeader } from "@/components/ui/section";
import { TreatmentsSignpost } from "./treatments-signpost";

/**
 * The top of the Treatments page: centred heading, the "Where to next" plaques, then the group tabs
 * (when there are treatments), right above the treatments they switch.
 */
export function TreatmentsHero({ tabs }: { tabs?: ReactNode }) {
  return (
    <div className="mb-10">
      <SectionHeader
        as="h1"
        align="center"
        className="mb-10"
        eyebrow="Our treatments"
        title={
          <>
            Fertility treatments, <span className="text-rose">explained.</span>
          </>
        }
        description="Choose who the treatment is for, then pick a treatment to learn more."
      />
      <TreatmentsSignpost />
      {tabs && <div className="mt-14">{tabs}</div>}
    </div>
  );
}
