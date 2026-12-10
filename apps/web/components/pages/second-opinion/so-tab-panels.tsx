import type { CSSProperties } from "react";
import { Reveal } from "@/components/common/reveal";
import { cn } from "@/lib/utils";
import { Knob } from "./so-knob";
import { ReasonsPuzzle } from "./so-puzzle";

const REASONS = [
  { title: "Earlier IVF or IUI cycles didn't work", detail: "We look at how you responded to the medicines and how your embryos grew." },
  { title: "You have questions about your embryos", detail: "We go through your embryology reports, day by day." },
  { title: "No clear reason has been found", detail: "We check for tests that may have been missed, for both partners." },
  { title: "You're unsure about extra treatments", detail: "We explain what each one does and whether it suits you." },
];

const STEPS = [
  { title: "Send a request", detail: "Our team calls to understand your history and tells you which reports to keep ready." },
  { title: "We review your records", detail: "Our doctors and embryologists go through your past cycles and recent tests." },
  { title: "One-to-one consultation", detail: "In person: your options, honestly explained, and a clear next step." },
];

/** Heading and short text at the top of a tab. */
export function TabIntro({ eyebrow, title, accent, text }: { eyebrow: string; title: string; accent: string; text: string }) {
  return (
    <Reveal>
      <span className="eyebrow mb-2 block">{eyebrow}</span>
      <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        {title} <span className="text-rose">{accent}</span>
      </h2>
      <p className="mt-3 max-w-[60ch] text-[17px] text-mutedInk">{text}</p>
    </Reveal>
  );
}

export function ReasonsPanel() {
  return (
    <div className="grid gap-8">
      <TabIntro
        eyebrow="Is this for you?"
        title="You might be looking for"
        accent="clarity."
        text="A second opinion helps when you're unsure what went wrong or what to do next. Our team will also tell you honestly if it won't help."
      />
      <Reveal delay={150}>
        <ReasonsPuzzle reasons={REASONS} />
      </Reveal>
    </div>
  );
}

/** The three steps as puzzle pieces that slide in and click together (`.so-join` in globals.css). */
export function StepsPanel() {
  return (
    <div className="grid gap-10">
      <TabIntro
        eyebrow="How it works"
        title="Three simple"
        accent="steps."
        text="One familiar team takes you from your request to a clear next step."
      />
      <ol className="flex flex-col md:flex-row md:justify-center">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            style={{ zIndex: 3 - i, "--off": `${(i - 1) * 90}px`, "--tilt": `${(i - 1) * 6}deg` } as CSSProperties}
            className={cn(
              "so-join relative flex min-h-[120px] flex-1 flex-col gap-1.5 rounded-xl px-5 py-4 md:max-w-[260px] md:px-7",
              i % 2 ? "bg-sky-2" : "bg-blush-2"
            )}
          >
            {i < STEPS.length - 1 && (
              <>
                <Knob side="bottom" className="md:hidden" />
                <Knob side="right" className="hidden md:block" />
              </>
            )}
            <span className={cn("relative font-mono text-[10px] font-semibold uppercase tracking-[0.12em]", i % 2 ? "text-sky-ink" : "text-rose")}>
              Piece {String(i + 1).padStart(2, "0")}
            </span>
            <b className="relative text-base text-ink">{step.title}</b>
            <span className="relative text-sm leading-relaxed text-ink/80">{step.detail}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
