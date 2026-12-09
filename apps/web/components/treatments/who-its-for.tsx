import { Check } from "lucide-react";
import { Reveal } from "@/components/common/reveal";
import { Section, SectionHeader } from "@/components/ui/section";
import type { TreatmentDetail } from "@/lib/treatments";

export function WhoItsFor({ items }: { items: TreatmentDetail["who_its_for"] }) {
  if (!items?.length) return null;
  return (
    <Section>
      <Reveal>
        <SectionHeader
          title="Who it's for"
          description="Common reasons this treatment is considered. Your doctor will advise after tests."
        />
      </Reveal>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <Reveal as="li" delay={150 + (i % 3) * 100} key={item.title} className="h-full rounded-2xl bg-blush p-6">
            <span className="mb-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-rose" aria-hidden="true">
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
            <h3 className="font-bold text-ink">{item.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-mutedInk">{item.text}</p>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}
