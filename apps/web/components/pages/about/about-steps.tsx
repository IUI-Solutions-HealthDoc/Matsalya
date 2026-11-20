import { Section, SectionHeader } from "@/components/ui/section";
import { cn } from "@/lib/utils";

const STEPS = [
  { title: "We listen", detail: "to your story and look at past reports" },
  { title: "Only needed tests", detail: "nothing extra, nothing rushed" },
  { title: "Your plan, in writing", detail: "options and next steps, in plain words" },
  { title: "You decide", detail: "with our honest advice beside you" },
];

/** "How we work": four numbered circles on a dotted line (the homepage steps, laid out sideways). */
export function AboutSteps() {
  return (
    <Section className="bg-gradient-to-b from-white to-blush">
      <SectionHeader
        align="center"
        eyebrow="How we work"
        title={
          <>
            Every step, <span className="text-rose">explained.</span>
          </>
        }
      />
      <ol className="relative grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {/* The dotted line joining the circles, on wide screens only */}
        <span
          aria-hidden="true"
          className="absolute inset-x-[12%] top-5 hidden border-t-2 border-dashed border-rose/30 lg:block"
        />
        {STEPS.map((step, i) => (
          <li key={step.title} className="relative text-center">
            <span
              className={cn(
                "mx-auto mb-3.5 grid h-10 w-10 place-items-center rounded-full font-mono text-[13px] font-semibold text-white ring-[6px] ring-white",
                i % 2 ? "bg-sky-ink" : "bg-rose"
              )}
              aria-hidden="true"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <b className="block text-ink">{step.title}</b>
            <span className="text-sm text-mutedInk">{step.detail}</span>
          </li>
        ))}
      </ol>
    </Section>
  );
}
