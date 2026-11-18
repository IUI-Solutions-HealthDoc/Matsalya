import { Check, FlaskConical, Heart, MessageCircle, RefreshCw, Snowflake, type LucideIcon } from "lucide-react";
import { Section } from "@/components/ui/section";

const HEADING = "text-[28px] font-semibold tracking-tight text-ink sm:text-4xl";

const OFFERS: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: FlaskConical, title: "IVF and ICSI", detail: "with an in-house embryology lab" },
  { icon: Heart, title: "IUI", detail: "for couples who need a simpler first step" },
  { icon: Snowflake, title: "Egg freezing", detail: "for those planning a family later" },
  { icon: RefreshCw, title: "Second opinions", detail: "on past treatment and test results" },
  { icon: MessageCircle, title: "Counselling and support", detail: "throughout your treatment" },
];

const PROMISES = [
  "Clear, written cost estimates before treatment begins",
  "Complete privacy for your records and your story",
  "Care that follows the ART Act and ICMR guidelines",
  "A team that treats you as a person, not a case number",
];

/** "What we offer": the services, two per row on wider screens. */
export function AboutOffer() {
  return (
    <Section>
      <span className="eyebrow mb-3.5 block">What we offer</span>
      <h2 className={HEADING}>Care for every step</h2>
      <ul className="mt-8 grid grid-cols-1 border-t border-line md:grid-cols-2 md:gap-x-14">
        {OFFERS.map(({ icon: Icon, title, detail }) => (
          <li key={title} className="flex items-center gap-4 border-b border-line py-5 text-[17px] text-[#3B2F37]">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky text-sky-ink" aria-hidden="true">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <b className="font-semibold text-ink">{title}</b> {detail}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** "Our promise to you": what patients can count on, as ticked statements on a light-blue band. */
export function AboutPromise() {
  return (
    <Section tone="sky">
      <span className="eyebrow mb-3.5 block">Our promise to you</span>
      <h2 className={HEADING}>What you can count on</h2>
      <ul className="mt-9 grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-x-14">
        {PROMISES.map((promise) => (
          <li key={promise} className="flex items-start gap-4 text-lg leading-snug text-ink sm:text-[19px]">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose text-white" aria-hidden="true">
              <Check className="h-4 w-4" />
            </span>
            <span className="min-w-0">{promise}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
