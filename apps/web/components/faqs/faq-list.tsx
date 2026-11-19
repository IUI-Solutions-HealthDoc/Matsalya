"use client";

import { useId, useState } from "react";
import { Minus, Plus, Stethoscope } from "lucide-react";
import type { FaqItem } from "@/lib/faqs";
import { cn } from "@/lib/utils";

/** One question bubble (right) whose answer bubble (left) slides open and closed smoothly. */
function FaqBubble({ faq, defaultOpen }: { faq: FaqItem; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const answerId = useId();

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={answerId}
        className="ml-auto flex w-fit max-w-[90%] items-center gap-3 rounded-2xl rounded-br-sm bg-rose/10 px-4 py-2.5 text-left text-[15px] font-semibold text-ink hover:bg-rose/15 sm:max-w-[85%]"
      >
        <span className="min-w-0">{faq.question}</span>
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
            open ? "bg-rose text-white" : "bg-white text-rose"
          )}
          aria-hidden="true"
        >
          {open ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
        </span>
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
          <div className="flex max-w-[90%] items-end gap-2 pt-2 sm:max-w-[85%]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose text-white" aria-hidden="true">
              <Stethoscope className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="whitespace-pre-line rounded-2xl rounded-bl-sm border border-sky-2 bg-sky px-4 py-2.5 text-sm leading-6 text-ink/80">
                {faq.answer}
              </p>
              <p className="mt-1 text-xs text-mutedInk">Matsalya care team</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Chat-style questions: the visitor's question on the right, the care team's answer on the left.
 * The first answer starts open (every FAQ list on the site does); each closes only when clicked.
 */
export function FaqList({
  faqs,
  frameless = false,
  className,
}: {
  faqs: FaqItem[];
  frameless?: boolean;
  className?: string;
}) {
  return (
    // A chat window: the bubbles sit inside a framed panel instead of floating at the page edges (unless frameless)
    <div
      className={cn(
        "space-y-4",
        !frameless && "rounded-3xl border border-line bg-white p-3 sm:p-6",
        className
      )}
    >
      {faqs.map((faq, i) => (
        <FaqBubble key={faq.id} faq={faq} defaultOpen={i === 0} />
      ))}
    </div>
  );
}
