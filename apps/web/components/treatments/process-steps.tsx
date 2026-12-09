import { Reveal } from "@/components/common/reveal";
import { StepTimeline } from "@/components/common/step-timeline";
import { Section, SectionHeader } from "@/components/ui/section";
import type { TreatmentDetail } from "@/lib/treatments";

/** "What to expect": the treatment's steps as a timeline. */
export function ProcessSteps({ steps }: { steps: TreatmentDetail["process_steps"] }) {
  if (!steps?.length) return null;
  return (
    <Section tone="blush" id="steps" className="scroll-mt-20">
      <Reveal>
        <SectionHeader
          title="What to expect"
          description="The usual steps, in order. Timings vary from person to person."
        />
      </Reveal>
      <StepTimeline steps={steps} />
    </Section>
  );
}
