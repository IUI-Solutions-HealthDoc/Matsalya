/** The treatments hub groups (the treatment's `category`; same values as the API's Category). */
export const TREATMENT_GROUPS = [
  // `tab` is the short name on the hub's group tabs
  { key: "women", label: "For women", tab: "For women", heading: "Women's treatments" },
  { key: "men", label: "For men", tab: "For men", heading: "Men's treatments" },
  { key: "advanced", label: "Advanced treatments", tab: "Advanced", heading: "Advanced treatments" },
] as const;

export type TreatmentGroupKey = (typeof TREATMENT_GROUPS)[number]["key"];
