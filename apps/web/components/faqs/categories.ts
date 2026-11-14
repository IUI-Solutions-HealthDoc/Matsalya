/** FAQ categories, in the order they're offered and shown; admins can still add their own. */
export const SUGGESTED_CATEGORIES = [
  "general",
  "first-visit",
  "treatments",
  "process",
  "success-and-risks",
  "costs-and-payment",
  "wellbeing",
  "legal-and-privacy",
];

/** "costs-and-payment" → "Costs and payment" */
export function categoryLabel(category: string) {
  const words = category.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Suggested categories in their set order first, then any others A–Z. */
export function sortCategories(categories: string[]) {
  const rank = (c: string) => {
    const i = SUGGESTED_CATEGORIES.indexOf(c);
    return i === -1 ? SUGGESTED_CATEGORIES.length : i;
  };
  return [...categories].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}
