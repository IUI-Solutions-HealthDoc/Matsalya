import { Badge } from "@/components/ui/badge";
import { Section, SectionHeader } from "@/components/ui/section";
import type { TreatmentDetail } from "@/lib/treatments";

export function ProcessSteps({ steps }: { steps: TreatmentDetail["process_steps"] }) {
  if (!steps?.length) return null;
  return (
    <Section tone="blush">
      <SectionHeader
        title="What to expect"
        description="The usual steps, in order. Timings vary from person to person."
      />
      <ol className="max-w-3xl space-y-6">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-4">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose text-sm font-bold text-white"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <div className="min-w-0 pt-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-ink">{step.title}</h3>
                {step.duration && <Badge>{step.duration}</Badge>}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-mutedInk">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
