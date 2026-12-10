"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Reveal } from "@/components/common/reveal";
import { cn } from "@/lib/utils";
import { TONES } from "./treatment-tones";
import { TreatmentPapers } from "./treatment-papers";
import { TREATMENTS } from "./treatments-data";

const TILTS = [-2, 1.5, -1, 2, -1.5, 1]; // each stamp tab leans a little

/**
 * Home treatments as a file: stamp tabs pick a treatment, and its papers slide out of the folder.
 * Tabs follow the ARIA tabs pattern (arrow keys, Home and End move between them).
 */
export function TreatmentFiles() {
  const [open, setOpen] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent) => {
    const last = TREATMENTS.length - 1;
    const next = { ArrowRight: open + 1, ArrowLeft: open - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = next > last ? 0 : next < 0 ? last : next;
    setOpen(index);
    tabs.current[index]?.focus();
  };

  return (
    <div>
      <Reveal>
        <div role="tablist" aria-label="Treatments" onKeyDown={onKeyDown} className="mb-7 flex flex-wrap gap-2.5 px-1.5 py-1 sm:gap-3.5">
          {TREATMENTS.map((t, i) => {
            const tone = TONES[t.theme];
            const selected = open === i;
            return (
              <button
                key={t.id}
                ref={(el) => { tabs.current[i] = el; }}
                type="button"
                role="tab"
                id={`tf-tab-${t.id}`}
                aria-selected={selected}
                aria-controls={`tf-panel-${t.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setOpen(i)}
                style={{ "--tilt": `${TILTS[i]}deg` } as CSSProperties}
                className={cn(
                  "tf-tab inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border-2 border-dashed bg-white px-3 font-mono text-[11.5px] font-semibold uppercase tracking-[0.08em] sm:min-h-[48px] sm:px-5 sm:text-[13.5px] sm:tracking-[0.12em] shadow-[0_6px_12px_-10px_rgb(43_33_40/0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/40 focus-visible:ring-offset-2",
                  selected ? tone.tabOn : tone.tab
                )}
              >
                <span className={selected ? "text-white/80" : tone.num}>{t.number}</span>
                {t.title}
              </button>
            );
          })}
        </div>
      </Reveal>

      <Reveal delay={120} className="relative isolate">
        <div className="relative z-10 grid overflow-hidden rounded-[22px] shadow-[0_24px_50px_-32px_rgb(90_33_64/0.45)]">
          {TREATMENTS.map((t, i) => (
            <div
              key={`wash-${t.id}`}
              aria-hidden="true"
              className={cn(
                "absolute inset-0 bg-gradient-to-b transition-opacity duration-500 motion-reduce:transition-none",
                TONES[t.theme].wash,
                open === i ? "opacity-100" : "opacity-0"
              )}
            />
          ))}
          {TREATMENTS.map((t, i) => {
            const tone = TONES[t.theme];
            const isOpen = open === i;
            return (
              <div
                key={t.id}
                role="tabpanel"
                id={`tf-panel-${t.id}`}
                aria-labelledby={`tf-tab-${t.id}`}
                inert={!isOpen}
                className={cn(
                  "tf-panel relative col-start-1 row-start-1 grid grid-cols-[minmax(0,1fr)] items-center gap-8 p-6 sm:p-9 xl:grid-cols-[300px_minmax(0,1fr)] xl:gap-9 xl:p-10",
                  isOpen && "is-open"
                )}
              >
                <div className="tf-intro flex flex-col gap-3">
                  <span className={cn("font-mono text-[12.5px] font-semibold uppercase tracking-[0.14em]", tone.text)}>
                    File {t.number}
                  </span>
                  <h3 className="text-[28px] font-bold leading-tight tracking-tight text-ink sm:text-[32px]">{t.title}</h3>
                  <p className="text-[15.5px] leading-relaxed text-[#4A3D45]">{t.description}</p>
                  <Link
                    href={t.href}
                    className={cn(buttonVariants({ size: "lg" }), "mt-2 self-start rounded-xl text-white", tone.button)}
                  >
                    Learn more<span className="sr-only"> about {t.title}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
                <TreatmentPapers t={t} />
              </div>
            );
          })}
        </div>
        {/* Two sheets peeking out under the folder */}
        <div aria-hidden="true" className="absolute inset-x-3.5 -bottom-2.5 h-8 rounded-b-[20px] bg-[#F6EEF2]" />
        <div aria-hidden="true" className="absolute inset-x-7 -bottom-[18px] -z-10 h-8 rounded-b-[18px] bg-[#EFF4F8]" />
      </Reveal>
    </div>
  );
}
