import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/lib/treatments";

/** Question/answer list. Native <details>: keyboard and screen-reader friendly, no JS. */
export function FaqList({ faqs }: { faqs: FaqItem[] }) {
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-white">
      {faqs.map((faq) => (
        <details key={faq.id} className="group px-5 sm:px-6">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">{faq.question}</span>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-rose transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <p className="whitespace-pre-line pb-5 text-sm leading-relaxed text-mutedInk">
            {faq.answer}
          </p>
        </details>
      ))}
    </div>
  );
}
