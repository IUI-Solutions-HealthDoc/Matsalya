"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import type { FaqItem } from "@/lib/faqs";
import { cn } from "@/lib/utils";

/** The question's address on /faqs, e.g. "Is IVF painful?" → "is-ivf-painful". */
export const faqSlug = (question: string) =>
  question.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

/** Numbered questions (01, 02, …); answers open smoothly behind an alternating blue or pink edge. */
export function FaqNumberedList({ faqs, openSlug }: { faqs: FaqItem[]; openSlug: string | null }) {
  return (
    <ol className="min-w-0 divide-y divide-line border-y border-line">
      {faqs.map((faq, i) => (
        <FaqRow key={faq.id} faq={faq} index={i} defaultOpen={openSlug ? faqSlug(faq.question) === openSlug : i === 0} />
      ))}
    </ol>
  );
}

function FaqRow({ faq, index, defaultOpen }: { faq: FaqItem; index: number; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [copied, setCopied] = useState(false);
  const answerId = useId();
  const slug = faqSlug(faq.question);
  const blue = index % 2 === 0;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${location.origin}/faqs#${slug}`);
    } catch {
      history.replaceState(null, "", `#${slug}`); // no clipboard: the address bar shows the link instead
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <li id={slug} className="scroll-mt-28">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={answerId}
        className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-4 py-5 text-left"
      >
        <span className={cn("font-mono text-sm font-semibold", blue ? "text-sky-ink" : "text-rose")} aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="text-base font-semibold text-ink transition-colors group-hover:text-rose sm:text-lg">{faq.question}</span>
        <Plus className={cn("h-5 w-5 self-center text-mutedInk transition-transform duration-300", open && "rotate-45")} aria-hidden="true" />
      </button>

      {/* Grows from 0 to its full height (and back); the answer stays in the page for search engines */}
      <div
        id={answerId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <div
            className={cn(
              "mb-5 ml-8 rounded-r-xl border-l-[3px] bg-gradient-to-r to-transparent px-4 py-3 sm:ml-9",
              blue ? "border-sky-ink from-sky" : "border-rose from-blush"
            )}
          >
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink/85 sm:text-[15px]">{faq.answer}</p>
            <button type="button" onClick={copyLink} className="mt-1 min-h-8 text-xs font-semibold text-sky-ink hover:underline">
              {copied ? "Link copied" : "Copy link"}
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
