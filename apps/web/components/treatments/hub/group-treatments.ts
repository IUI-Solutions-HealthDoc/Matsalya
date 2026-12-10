import type { TreatmentListItem } from "@/lib/treatments";
import { TREATMENT_GROUPS } from "@/lib/treatment-groups";

export interface HubGroup {
  key: string;
  label: string;
  tab: string;
  heading: string;
  blue: boolean; // groups alternate pink and blue
  treatments: TreatmentListItem[];
}

/**
 * The hub's groups, in order, with their treatments (already in the admin's hub order).
 * Empty groups are left out. A treatment needs a group to be published, so every one has a tab.
 */
export function groupTreatments(treatments: TreatmentListItem[]): HubGroup[] {
  return TREATMENT_GROUPS.map((g) => ({
    key: g.key,
    label: g.label,
    tab: g.tab,
    heading: g.heading,
    treatments: treatments.filter((t) => t.category === g.key),
  }))
    .filter((g) => g.treatments.length > 0)
    .map((g, i) => ({ ...g, blue: i % 2 === 1 }));
}
