"use client";

import { useEffect, useState } from "react";
import type { LegalSection } from "@/lib/legal";
import { cn } from "@/lib/utils";

/**
 * "On this page": a link to each numbered section. The section being read is highlighted.
 * Sticky beside the text on wide screens; hidden on smaller ones, where the page is short to scroll.
 */
export function LegalToc({ sections }: { sections: Pick<LegalSection, "id" | "title">[] }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const headings = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);
    // A section counts as "being read" once its heading passes the top quarter of the screen
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -75% 0px" }
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav aria-label="On this page" className="sticky top-28 hidden lg:block">
      <span className="eyebrow mb-3 block">On this page</span>
      <ul className="border-l border-line text-sm">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "location" : undefined}
              onClick={() => setActive(s.id)}
              className={cn(
                "-ml-px block border-l-2 py-1.5 pl-4 pr-2 leading-snug transition-colors",
                active === s.id
                  ? "border-rose font-medium text-rose"
                  : "border-transparent text-mutedInk hover:text-ink"
              )}
            >
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
