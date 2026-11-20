import { Section, SectionHeader } from "@/components/ui/section";
import { cn } from "@/lib/utils";

const STEPS = [
  { title: "Arrive and check in", text: "A friendly welcome at the front desk. We will already have your request." },
  { title: "Meet your coordinator", text: "Your point of contact introduces themselves and explains the visit." },
  { title: "Your consultation", text: "A private conversation. We listen first, then explain your options." },
  { title: "Leave with a plan", text: "Next steps in writing, and time to decide. Nothing is started without you." },
];

/** "What happens when you arrive": four numbered cards. */
export function FacilityVisitSteps() {
  return (
    <Section tone="sky">
      <SectionHeader
        align="center"
        eyebrow="Your first visit"
        title="What happens when you arrive"
        description="A short, unhurried visit. Here is what to expect."
      />
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {STEPS.map((step, i) => (
          <li key={step.title} className="rounded-2xl bg-white p-5 shadow-xs">
            <span
              className={cn(
                "mb-4 grid h-9 w-9 place-items-center rounded-full font-mono text-xs font-semibold text-white",
                i % 2 ? "bg-sky-ink" : "bg-rose"
              )}
              aria-hidden="true"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <h3 className="font-bold text-ink">{step.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-mutedInk">{step.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
