import { Reveal } from "@/components/common/reveal";
import { Section, SectionHeader } from "@/components/ui/section";
import { getTreatments } from "@/lib/treatments";
import { TreatmentCard } from "./treatment-card";

/** Up to 3 other treatments, in hub order, so a visitor doesn't reach a dead end. */
export async function OtherTreatments({ currentId }: { currentId: string }) {
  const others = (await getTreatments().catch(() => [])).filter((t) => t.id !== currentId).slice(0, 3);
  if (others.length === 0) return null;

  return (
    <Section>
      <Reveal>
        <SectionHeader title="Other treatments" />
      </Reveal>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {others.map((t, i) => (
          <Reveal as="li" delay={150 + i * 100} key={t.id}>
            <TreatmentCard treatment={t} tone={i % 2 ? "blue" : "pink"} />
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}
