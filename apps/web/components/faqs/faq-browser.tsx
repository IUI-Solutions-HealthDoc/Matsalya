"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import type { FaqItem } from "@/lib/faqs";
import { sortCategories } from "./categories";
import { faqSlug, FaqNumberedList } from "./faq-numbered-list";
import { FaqTopicMenu } from "./faq-topic-menu";
import { useGentleSwap } from "./use-gentle-swap";

/**
 * The FAQs page: a search over every question, a topic menu, and the chosen topic's numbered questions.
 * A shared link such as /faqs#is-ivf-painful opens that question's topic and answer and scrolls to it.
 */
export function FaqBrowser({ faqs }: { faqs: FaqItem[] }) {
  const categories = sortCategories([...new Set(faqs.map((f) => f.category))]);
  const [topic, setTopic] = useState(categories[0]); // chosen in the menu
  const [listTopic, setListTopic] = useState(categories[0]); // whose questions are showing (follows after the fade)
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<string | null>(null); // the question a shared link points to
  const { box, style, swap } = useGentleSwap();

  useEffect(() => {
    const openFromHash = () => {
      const slug = decodeURIComponent(location.hash.slice(1));
      const faq = faqs.find((f) => faqSlug(f.question) === slug);
      if (!faq) return; // e.g. #ask-our-team, which opens the pop-up instead
      setQuery("");
      setTopic(faq.category);
      setListTopic(faq.category);
      setTarget(slug);
      requestAnimationFrame(() => document.getElementById(slug)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [faqs]);

  const q = query.trim().toLowerCase();
  const shown = q
    ? faqs.filter((f) => `${f.question} ${f.answer}`.toLowerCase().includes(q))
    : faqs.filter((f) => f.category === listTopic);

  return (
    <div>
      <label className="mx-auto mb-10 flex h-12 max-w-xl items-center gap-2 rounded-full border border-line bg-white px-5 shadow-sm focus-within:border-rose focus-within:ring-2 focus-within:ring-rose/20">
        <Search className="h-4 w-4 shrink-0 text-sky-ink" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions…"
          aria-label="Search questions"
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
        />
      </label>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-10">
        <FaqTopicMenu
          categories={categories}
          active={q ? null : topic}
          onSelect={(c) => {
            if (c === topic && !q) return;
            setTopic(c); // the menu moves at once; the questions follow after the old ones fade out
            swap(() => {
              setListTopic(c);
              setQuery("");
            });
          }}
        />
        <div ref={box} style={style} className="min-w-0">
          {shown.length > 0 ? (
            // A new key starts the list fresh: the first answer (or the shared one) open
            <FaqNumberedList key={q ? `search:${q}` : `${listTopic}:${target}`} faqs={shown} openSlug={q ? null : target} />
          ) : (
            <p className="py-6 text-mutedInk">No questions match “{query}”.</p>
          )}
        </div>
      </div>
    </div>
  );
}
