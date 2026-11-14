import type { FaqItem } from "@/lib/faqs";
import { FaqList } from "./faq-list";

/** "costs-and-payment" → "Costs and payment" */
export function categoryLabel(category: string) {
  const words = category.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** One heading and list per category, in the API's order. A single category needs no heading. */
export function FaqGroups({ faqs }: { faqs: FaqItem[] }) {
  const groups = new Map<string, FaqItem[]>();
  for (const faq of faqs) {
    groups.set(faq.category, [...(groups.get(faq.category) ?? []), faq]);
  }
  if (groups.size === 1) return <FaqList faqs={faqs} />;

  return (
    <div className="space-y-10">
      {Array.from(groups, ([category, items]) => (
        <div key={category}>
          <h2 className="mb-4 text-xl font-bold text-ink">{categoryLabel(category)}</h2>
          <FaqList faqs={items} />
        </div>
      ))}
    </div>
  );
}
