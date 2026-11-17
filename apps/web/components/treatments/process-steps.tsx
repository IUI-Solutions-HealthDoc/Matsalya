import { Section, SectionHeader } from "@/components/ui/section";
import type { TreatmentDetail } from "@/lib/treatments";

/** The steps as a timeline: numbered circles joined by a line, each duration in a pill. */
export function ProcessSteps({ steps }: { steps: TreatmentDetail["process_steps"] }) {
  if (!steps?.length) return null;
  return (
    <Section tone="blush" id="steps" className="scroll-mt-20">
      <SectionHeader
        title="What to expect"
        description="The usual steps, in order. Timings vary from person to person."
      />
      <ol className="max-w-3xl">
        {steps.map((step, i) => (
          <li key={step.title} className="relative flex gap-4 pb-8 last:pb-0">
            {i < steps.length - 1 && (
              <span className="absolute bottom-0 left-[17px] top-10 w-0.5 bg-rose/20" aria-hidden="true" />
            )}
            <span
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose text-sm font-bold text-white ring-4 ring-blush"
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
    </Section>
  );
}
