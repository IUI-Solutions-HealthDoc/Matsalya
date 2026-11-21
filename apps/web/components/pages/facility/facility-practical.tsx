import { Section, SectionHeader } from "@/components/ui/section";

const DETAILS = [
  {
    title: "Parking and access",
    text: "Parking is available near the entrance. The building has a step-free entrance and a lift to every floor.",
  },
  {
    title: "What to bring",
    text: "Any earlier reports, a list of your medicines and your questions. If you have nothing yet, that is fine.",
  },
  {
    title: "Who can come with you",
    text: "Your partner, a family member or a friend are all welcome. Please tell us if you need any help getting around.",
  },
];

/** "Practical details": three short notes for the first visit. */
export function FacilityPractical() {
  return (
    <Section>
      <SectionHeader align="center" eyebrow="Getting here" title="Practical details" />
      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        {DETAILS.map((detail) => (
          <div key={detail.title} className="border-t-2 border-rose/30 pt-4">
            <h3 className="font-bold text-ink">{detail.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-mutedInk">{detail.text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
