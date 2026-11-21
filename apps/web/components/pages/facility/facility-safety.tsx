import { Section, SectionHeader } from "@/components/ui/section";

const MEASURES = [
  { title: "Hygiene protocols", text: "Cleaning and sterilisation routines followed throughout the day." },
  { title: "Privacy first", text: "Private rooms and careful handling of your information." },
  { title: "Clear records", text: "Every sample and step is labelled and checked twice." },
  { title: "Trained team", text: "Staff trained for their roles, with regular refreshers." },
  { title: "Accessible entrance", text: "Step-free access and clear signage throughout." },
  { title: "Calm waiting areas", text: "Quiet seating, away from the busy parts of the clinic." },
];

/** "How we keep things safe": six numbered points. */
export function FacilitySafety() {
  return (
    <Section tone="sky">
      <SectionHeader align="center" eyebrow="Care and safety" title="How we keep things safe" />
      <ol className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {MEASURES.map((measure, i) => (
          <li key={measure.title} className="flex gap-3">
            <span className="font-mono text-xs font-semibold leading-6 text-rose" aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <h3 className="font-bold text-ink">{measure.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-mutedInk">{measure.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
