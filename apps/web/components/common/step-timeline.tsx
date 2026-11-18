import { cn } from "@/lib/utils";

interface TimelineStep {
  title: string;
  description: string;
  duration?: string | null;
}

const TONES = {
  rose: { dot: "bg-rose ring-blush", line: "bg-rose/20" }, // on a blush band (treatment pages)
  sky: { dot: "bg-sky-ink ring-white/70", line: "bg-sky-ink/25" }, // on the blue-to-pink box (Second Opinion)
};

/** Steps as a timeline: numbered circles joined by a line, each duration in a pill. */
export function StepTimeline({ steps, tone = "rose" }: { steps: TimelineStep[]; tone?: keyof typeof TONES }) {
  const colors = TONES[tone];
  return (
    <ol className="max-w-3xl">
      {steps.map((step, i) => (
        <li key={`${i}-${step.title}`} className="relative flex gap-4 pb-8 last:pb-0">
          {i < steps.length - 1 && (
            <span className={cn("absolute bottom-0 left-[17px] top-10 w-0.5", colors.line)} aria-hidden="true" />
          )}
          <span
            className={cn("relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ring-4", colors.dot)}
            aria-hidden="true"
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1 pt-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3 className="font-bold text-ink">{step.title}</h3>
              {step.duration && (
                <span className="rounded-full bg-sky px-3 py-0.5 text-xs font-medium text-sky-ink">{step.duration}</span>
              )}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-mutedInk">{step.description}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
