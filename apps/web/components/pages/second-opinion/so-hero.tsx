import { Reveal } from "@/components/common/reveal";
import { buttonVariants } from "@/components/ui/button";

const READY = ["Past cycle summaries", "Embryology reports", "Hormone and scan results", "Semen analysis, if any"];

/** Header: the page's promise, the request button, and what's helpful to have ready. */
export function SoHero() {
  return (
    <header className="bg-[radial-gradient(60%_80%_at_10%_0%,var(--blush2),transparent_70%),radial-gradient(55%_80%_at_100%_20%,var(--sky2),transparent_70%),linear-gradient(180deg,var(--blush),#fff)] pb-10 pt-28 sm:pb-12 sm:pt-32">
      {/* The label sits above both columns, so the card's top lines up with the heading's */}
      <Reveal className="container mx-auto max-w-[1120px] px-6">
        <span className="eyebrow mb-3 block">Second opinion</span>
      </Reveal>
      <div className="container mx-auto grid max-w-[1120px] grid-cols-1 items-start gap-10 px-6 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
        <Reveal>
          <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">
            A fresh look at <span className="text-rose">your case.</span>
          </h1>
          <p className="mt-4 max-w-[56ch] text-lg text-mutedInk">
            If you have had treatment elsewhere, our specialists can review your reports and discuss possible next
            steps with you.
          </p>
          <a href="#request-review" className={buttonVariants({ className: "mt-7" })}>
            Request a review
          </a>
        </Reveal>

        <Reveal delay={150}>
          <aside className="rounded-3xl border border-line bg-white/80 p-6 shadow-[0_20px_44px_-34px_rgb(63_111_149/0.6)]">
            <b className="block text-ink">Helpful to have ready</b>
            <ul className="mt-3 grid gap-2 text-[15px] text-ink">
              {READY.map((item, i) => (
                <li key={item} className="flex gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`mt-2 h-2 w-2 shrink-0 rounded-full ${i % 2 ? "bg-sky-ink" : "bg-rose"}`}
                  />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] text-mutedInk">Don&apos;t have them all? That&apos;s fine, we&apos;ll tell you what we need.</p>
          </aside>
        </Reveal>
      </div>
    </header>
  );
}
