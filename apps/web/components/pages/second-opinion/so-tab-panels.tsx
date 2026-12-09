import { Reveal } from "@/components/common/reveal";
import { cn } from "@/lib/utils";

const REASONS = [
  { title: "Earlier IVF or IUI cycles didn't work", detail: "We look at how you responded to the medicines and how your embryos grew." },
  { title: "You have questions about your embryos", detail: "We go through your embryology reports, day by day." },
  { title: "No clear reason has been found", detail: "We check for tests that may have been missed, for both partners." },
  { title: "You're unsure about extra treatments", detail: "We explain what each one does and whether it suits you." },
];

const STEPS = [
  { title: "Send a request", detail: "Our team calls to understand your history and tells you which reports to keep ready." },
  { title: "We review your records", detail: "Our doctors and embryologists go through your past cycles and recent tests." },
  { title: "One-to-one consultation", detail: "In person: your options, honestly explained, and a clear next step." },
];

/** Heading and short text on the left of a tab. */
export function TabIntro({ eyebrow, title, accent, text }: { eyebrow: string; title: string; accent: string; text: string }) {
  return (
    <Reveal>
      <span className="eyebrow mb-2 block">{eyebrow}</span>
      <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        {title} <span className="text-rose">{accent}</span>
      </h2>
      <p className="mt-3 text-[17px] text-mutedInk">{text}</p>
    </Reveal>
  );
}

/** A numbered or ticked list in pink and blue (the tab's right side); its items come in one after another. */
function MarkedList({ items, mark }: { items: { title: string; detail: string }[]; mark: (i: number) => string }) {
  return (
    <ol className="grid gap-4">
      {items.map((item, i) => (
        <Reveal as="li" delay={150 + i * 100} key={item.title} className="grid grid-cols-[40px_1fr] items-start gap-3.5">
          <span
            aria-hidden="true"
            className={cn(
              "grid h-9 w-9 place-items-center rounded-full font-mono text-[13px] font-semibold text-white",
              i % 2 ? "bg-sky-ink" : "bg-rose"
            )}
          >
            {mark(i)}
          </span>
          <div>
            <b className="block text-ink">{item.title}</b>
            <span className="text-[15px] text-mutedInk">{item.detail}</span>
          </div>
        </Reveal>
      ))}
    </ol>
  );
}

export function ReasonsPanel() {
  return (
    <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-2 md:gap-16">
      <TabIntro
        eyebrow="Is this for you?"
        title="You might be looking for"
        accent="clarity."
        text="A second opinion helps when you're unsure what went wrong or what to do next. Our team will also tell you honestly if it won't help."
      />
      <MarkedList items={REASONS} mark={() => "✓"} />
    </div>
  );
}

export function StepsPanel() {
  return (
    <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-2 md:gap-16">
      <TabIntro
        eyebrow="How it works"
        title="Three simple"
        accent="steps."
        text="One familiar team takes you from your request to a clear next step."
      />
      <MarkedList items={STEPS} mark={(i) => String(i + 1)} />
    </div>
  );
}
