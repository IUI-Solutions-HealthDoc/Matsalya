"use client";

import { useState } from "react";
import type { FaqItem } from "@/lib/faqs";
import { cn } from "@/lib/utils";
import { categoryLabel, sortCategories } from "./categories";
import { FaqList } from "./faq-list";

const SEARCH_FROM = 15; // show the search box from this many FAQs

/** One topic at a time: pick a category to see its questions. Search looks through all of them. */
export function FaqGroups({ faqs }: { faqs: FaqItem[] }) {
  const groups = new Map<string, FaqItem[]>();
  for (const faq of faqs) groups.set(faq.category, [...(groups.get(faq.category) ?? []), faq]);
  const categories = sortCategories(Array.from(groups.keys()));

  const [active, setActive] = useState(categories[0]);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = faqs.filter((f) => `${f.question} ${f.answer}`.toLowerCase().includes(q));

  return (
    <div className="space-y-6">
      {faqs.length >= SEARCH_FROM && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions…"
          aria-label="Search FAQs"
          className="h-11 w-full rounded-full border border-line bg-white px-5 text-sm focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/20"
        />
      )}

      {q ? (
        matches.length > 0 ? (
          <FaqList faqs={matches} />
        ) : (
          <p className="text-center text-mutedInk">No questions match “{query}”.</p>
        )
      ) : (
        <>
          {categories.length > 1 && (
            // One scrolling row on phones; wraps and centres on wider screens
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setActive(c)}
                  aria-pressed={c === active}
                  className={cn(
                    "flex min-h-9 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
                    c === active
                      ? "border-rose bg-rose text-white"
                      : "border-line bg-white text-ink hover:border-rose hover:text-rose"
                  )}
                >
                  {categoryLabel(c)}
                </button>
              ))}
            </div>
          )}
          {/* Every topic stays in the page (so search engines see all questions); only one is shown */}
          {categories.map((c, i) => (
            <div key={c} hidden={c !== active}>
              <FaqList faqs={groups.get(c) ?? []} openFirst={i === 0} />
            </div>
          ))}
        </>
      )}
    </div>
  );
}
