/** The treatments hub groups (the treatment's `category`; same values as the API's Category). */
export const TREATMENT_GROUPS = [
  { key: "women", label: "For women", heading: "Women's treatments" },
  { key: "men", label: "For men", heading: "Men's treatments" },
  { key: "advanced", label: "Advanced treatments", heading: "Advanced treatments" },
] as const;

export type TreatmentGroupKey = (typeof TREATMENT_GROUPS)[number]["key"];
