import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Section, SectionHeader } from "@/components/ui/section";

// Placeholder content until the Treatment API is ready
const PLACEHOLDER_TREATMENTS = [
  { title: "IVF", description: "Fertilisation in the lab, with embryos cultured to blastocyst." },
  { title: "ICSI", description: "A single sperm injected into each egg, often for male factor." },
  { title: "IUI", description: "Prepared sperm placed in the uterus around ovulation." },
];

export default function Page() {
  return (
    <>
      <Section tone="white" spacing="lg">
        <SectionHeader
          eyebrow="Evidence-Based Care"
          title="Treatments & Clinical Solutions"
          description="Placeholder ready for implementation. Content will come from the Treatment API."
          action={
            <Link href="/second-opinion" className={buttonVariants({ variant: "link" })}>
              Need a second opinion? →
            </Link>
          }
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PLACEHOLDER_TREATMENTS.map((treatment) => (
            <Card key={treatment.title}>
              <CardTitle>{treatment.title}</CardTitle>
              <CardDescription>{treatment.description}</CardDescription>
            </Card>
          ))}
        </div>
      </Section>

      <Section tone="sky">
        <SectionHeader
          align="center"
          title="Not sure where to start?"
          description="Our team will call you to talk through your options."
        />
        <div className="flex justify-center">
          <Link href="/contact" className={buttonVariants()}>
            Book Your Consultation
          </Link>
        </div>
      </Section>
    </>
  );
}
