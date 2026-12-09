"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ScrollReveal } from "@/components/common/scroll-reveal";
import { cn } from "@/lib/utils";
import { TREATMENTS, type TreatmentId, type TreatmentItem } from "./treatments-data";

const THEMES = {
  rose: {
    active:
      "border-rose/25 bg-[radial-gradient(95%_85%_at_100%_0%,rgba(246,220,230,0.85)_0%,rgba(252,241,245,0.5)_46%,#ffffff_100%)] shadow-[0_24px_56px_-32px_rgb(143_58_98/0.45)]",
    spine: "border-line/80 bg-blush/55 hover:bg-blush/85",
    scrim: "from-blush/90 via-blush/65 to-blush/90",
    accent: "text-rose",
    dot: "bg-rose",
  },
  sky: {
    active:
      "border-sky-ink/25 bg-[radial-gradient(95%_85%_at_100%_0%,rgba(217,233,244,0.85)_0%,rgba(238,245,250,0.5)_46%,#ffffff_100%)] shadow-[0_24px_56px_-32px_rgb(63_111_149/0.42)]",
    spine: "border-sky-2/90 bg-sky/55 hover:bg-sky/85",
    scrim: "from-sky/90 via-sky/65 to-sky/90",
    accent: "text-sky-ink",
    dot: "bg-sky-ink",
  },
};

function FolioCopy({ t, compact = false }: { t: TreatmentItem; compact?: boolean }) {
  const theme = THEMES[t.theme];
  return (
    <div className="flex flex-1 min-w-0 flex-col justify-between">
      <div>
        {!compact && (
          <>
            <span
              className={cn(
                "mb-3 block font-mono text-xs font-semibold tracking-[0.18em]",
                theme.accent
              )}
            >
              {t.number} / 06
            </span>
            <h3 className="mb-3 text-3xl font-bold tracking-tight text-ink">{t.title}</h3>
          </>
        )}
        <p className="text-sm xl:text-[15px] leading-relaxed text-mutedInk">{t.description}</p>

        <div className="mt-5 border-t border-line/70 pt-4">
          <span className="mb-2.5 block font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-mutedInk">
            Who it is suited for
          </span>
          <ul className="space-y-2 text-xs sm:text-[13px] text-ink/90">
            {t.whoItsFor.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span
                  className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", theme.dot)}
                  aria-hidden="true"
                />
                <span className="leading-snug">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6">
        <Link
          href={t.href}
          className={cn(
            "group/link inline-flex items-center gap-2 text-sm font-semibold transition-colors hover:underline",
            theme.accent
          )}
        >
          <span>Read full {t.title} guide</span>
          <span
            aria-hidden="true"
            className="inline-block transition-transform duration-300 group-hover/link:translate-x-1"
          >
            →
          </span>
        </Link>
      </div>
    </div>
  );
}

export function TreatmentsCarousel() {
  const [activeId, setActiveId] = useState<TreatmentId>("ivf");

  return (
    <div>
      {/* Desktop: Sculptural Horizontal Expanding Folios with Arched Photography */}
      <ScrollReveal variant="fade-up" duration={700} className="hidden lg:block">
        <div className="flex h-[440px] w-full gap-3">
          {TREATMENTS.map((t) => {
            const active = activeId === t.id;
            const theme = THEMES[t.theme];
            return (
              <article
                key={t.id}
                onMouseEnter={() => setActiveId(t.id)}
                className={cn(
                  "group relative basis-0 overflow-hidden rounded-[28px] border transition-[flex-grow,background-color,border-color,box-shadow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  active ? cn("grow-[5.2]", theme.active) : cn("grow-[0.62] min-w-[60px]", theme.spine)
                )}
              >
                {/* Collapsed spine layer */}
                <button
                  type="button"
                  onClick={() => setActiveId(t.id)}
                  onFocus={() => setActiveId(t.id)}
                  inert={active}
                  aria-hidden={active}
                  tabIndex={active ? -1 : 0}
                  aria-expanded={false}
                  className={cn(
                    "absolute inset-0 flex h-full w-full flex-col items-center justify-between py-7 px-2 text-left transition-opacity ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose/40",
                    active
                      ? "pointer-events-none opacity-0 duration-150 delay-0"
                      : "pointer-events-auto opacity-100 duration-300 delay-250"
                  )}
                >
                  <Image
                    src={t.imageUrl}
                    alt=""
                    fill
                    sizes="80px"
                    className="object-cover opacity-[0.14] transition-opacity duration-500 group-hover:opacity-[0.26]"
                  />
                  <div
                    className={cn("pointer-events-none absolute inset-0 bg-gradient-to-b", theme.scrim)}
                    aria-hidden="true"
                  />
                  <span
                    className={cn(
                      "relative z-10 font-mono text-xs font-semibold tracking-wider",
                      theme.accent
                    )}
                  >
                    {t.number}
                  </span>
                  <span className="relative z-10 [writing-mode:vertical-rl] rotate-180 whitespace-nowrap text-[15px] font-semibold tracking-tight text-ink/85">
                    {t.title}
                  </span>
                </button>

                {/* Expanded editorial spread layer */}
                <div
                  inert={!active}
                  aria-hidden={!active}
                  className={cn(
                    "absolute inset-0 transition-[opacity,transform] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    active
                      ? "pointer-events-auto opacity-100 translate-y-0 duration-500 delay-200"
                      : "pointer-events-none opacity-0 translate-y-1.5 duration-150 delay-0"
                  )}
                >
                  <div className="flex h-full w-[560px] xl:w-[620px] items-stretch gap-6 xl:gap-7 p-7 xl:p-9">
                    <FolioCopy t={t} />
                    <div className="relative w-[190px] xl:w-[215px] shrink-0 overflow-hidden rounded-t-[110px] rounded-b-[24px] border-4 border-white shadow-md">
                      <Image
                        src={t.imageUrl}
                        alt={t.title}
                        fill
                        sizes="240px"
                        className={cn(
                          "object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                          active ? "scale-100" : "scale-105"
                        )}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </ScrollReveal>

      {/* Mobile & Tablet: Expanding Ribbons with Framed Photography */}
      <div className="space-y-3 lg:hidden">
        {TREATMENTS.map((t, idx) => {
          const active = activeId === t.id;
          const theme = THEMES[t.theme];
          return (
            <ScrollReveal key={t.id} variant="fade-up" delay={idx * 60}>
              <article
                className={cn(
                  "overflow-hidden rounded-[24px] border transition-colors duration-300",
                  active ? theme.active : theme.spine
                )}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(t.id)}
                  aria-expanded={active}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose/40"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className={cn("font-mono text-xs font-semibold tracking-wider", theme.accent)}>
                      {t.number}
                    </span>
                    <span className="text-lg font-bold tracking-tight text-ink truncate">
                      {t.title}
                    </span>
                  </div>
                  <span
                    aria-hidden="true"
                    className="text-lg font-light text-mutedInk leading-none shrink-0"
                  >
                    {active ? "−" : "+"}
                  </span>
                </button>
                <div
                  inert={!active}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="px-5 pb-6 pt-1">
                      <div className="relative mb-5 h-44 w-full overflow-hidden rounded-2xl border-2 border-white shadow-sm">
                        <Image
                          src={t.imageUrl}
                          alt={t.title}
                          fill
                          sizes="(max-width: 1024px) 100vw, 400px"
                          className="object-cover"
                        />
                      </div>
                      <FolioCopy t={t} compact />
                    </div>
                  </div>
                </div>
              </article>
            </ScrollReveal>
          );
        })}
      </div>
    </div>
  );
}
