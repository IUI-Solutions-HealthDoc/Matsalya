import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Section, SectionHeader } from "@/components/ui/section";
import type { TreatmentDetail } from "@/lib/treatments";

export function WhoItsFor({ items }: { items: TreatmentDetail["who_its_for"] }) {
  if (!items?.length) return null;
  return (
    <Section>
      <SectionHeader
        title="Who it's for"
        description="Common reasons this treatment is considered. Your doctor will advise after tests."
      />
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.title}>
            <Card className="h-full">
              <CardTitle>{item.title}</CardTitle>
              <CardDescription>{item.text}</CardDescription>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}
