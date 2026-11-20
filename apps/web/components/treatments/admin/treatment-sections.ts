import { TREATMENT_GROUPS } from "@/lib/treatment-groups";
import type { TreatmentAdminListItem } from "./treatment-form";

export interface TreatmentSection {
  key: string; // women | men | advanced | none
  label: string;
  rows: TreatmentAdminListItem[];
}

const NO_GROUP = { key: "none", label: "No group yet" };

/**
 * The admin list in sections, in the hub's group order, each keeping the saved order.
 * Empty sections are left out. Treatments without a known group go in "No group yet" at the end.
 */
export function toSections(treatments: TreatmentAdminListItem[]): TreatmentSection[] {
  const known = new Set<string>(TREATMENT_GROUPS.map((g) => g.key));
  return [...TREATMENT_GROUPS, NO_GROUP]
    .map((g) => ({
      key: g.key,
      label: g.label,
      rows: treatments.filter((t) =>
        g.key === NO_GROUP.key ? !t.category || !known.has(t.category) : t.category === g.key
      ),
    }))
    .filter((s) => s.rows.length > 0);
}

/**
 * The full list after moving one row inside its section. The website keeps one order and
 * filters by group, so saving the sections one after another gives each group its own order.
 */
export function moveWithinSection(
  sections: TreatmentSection[],
  sectionKey: string,
  from: number,
  to: number
): TreatmentAdminListItem[] {
  return sections.flatMap((s) => {
    if (s.key !== sectionKey) return s.rows;
    const rows = [...s.rows];
    rows.splice(to, 0, ...rows.splice(from, 1));
    return rows;
  });
}
