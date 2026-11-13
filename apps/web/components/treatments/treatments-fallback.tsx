import { Card, CardDescription, CardTitle } from "@/components/ui/card";

// Shown only when the treatments API can't be reached. Same wording as the old placeholder.
const CORE_TREATMENTS = [
  { title: "IVF", description: "Fertilisation in the lab, with embryos cultured to blastocyst." },
  { title: "ICSI", description: "A single sperm injected into each egg, often for male factor." },
  { title: "IUI", description: "Prepared sperm placed in the uterus around ovulation." },
];

/** Static list of core treatments, without links, because detail pages would fail too. */
export function TreatmentsFallback() {
  return (
    <>
      <p className="mb-6 text-sm text-mutedInk">
        Full details are temporarily unavailable. Our team can talk you through your options.
      </p>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {CORE_TREATMENTS.map((treatment) => (
          <li key={treatment.title}>
            <Card className="h-full">
              <CardTitle>{treatment.title}</CardTitle>
              <CardDescription>{treatment.description}</CardDescription>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
