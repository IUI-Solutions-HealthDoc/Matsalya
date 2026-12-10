import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { TONES } from "./treatment-tones";
import type { TreatmentItem } from "./treatments-data";

// Where each paper starts (tucked in the file) and where it lands; `.tf-paper` in globals.css.
const slide = (from: string, to: string, delay: string) =>
  ({ "--from": from, "--to": to, "--delay": delay }) as CSSProperties;

/** The three papers that slide out of an open treatment file: photo, "Who it's for" note, first step. */
export function TreatmentPapers({ t }: { t: TreatmentItem }) {
  const tone = TONES[t.theme];
  return (
    <div className="flex flex-wrap items-start justify-center gap-x-5 gap-y-8 xl:relative xl:block xl:h-[340px]">
      {/* Taped photo */}
      <div
        aria-hidden="true"
        className="tf-paper relative w-[170px] bg-white p-2.5 pb-9 shadow-[0_16px_26px_-16px_rgb(43_33_40/0.5)] xl:absolute xl:left-0 xl:top-[30px]"
        style={slide("translateY(-40px) rotate(-12deg)", "rotate(-6deg)", "0.05s")}
      >
        <span className="absolute -top-3 left-1/2 h-[22px] w-[70px] -translate-x-1/2 rotate-3 border border-ink/10 bg-white/60" />
        <span className="relative block aspect-square overflow-hidden">
          <Image src={t.imageUrl} alt="" fill sizes="150px" className="object-cover" />
        </span>
        <span className="absolute inset-x-2 bottom-2.5 truncate text-center font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-mutedInk">
          {t.title}
        </span>
      </div>

      {/* Clipped note */}
      <div
        className="tf-paper relative w-full max-w-[250px] rounded-md px-5 pb-8 pt-7 shadow-[0_16px_28px_-18px_rgb(43_33_40/0.5)] xl:absolute xl:left-[186px] xl:top-0"
        style={{
          ...slide("translateX(-140px)", "translateY(14px) rotate(2deg)", "0.18s"),
          background: "repeating-linear-gradient(180deg, #fff 0 29px, #EDE4EA 29px 30px)",
        }}
      >
        <svg
          width="20" height="40" viewBox="0 0 22 44" fill="none" stroke="#9A8F96" strokeWidth="2"
          strokeLinecap="round" aria-hidden="true" className="absolute -top-4 right-6"
        >
          <path d="M7 14V34a4 4 0 0 0 8 0V9a6 6 0 0 0-12 0v24" />
        </svg>
        <h4 className={cn("font-mono text-[11px] font-semibold uppercase leading-[30px] tracking-[0.14em]", tone.text)}>
          Who it&apos;s for
        </h4>
        <ul className="text-sm leading-[30px] text-ink">
          {t.whoItsFor.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <svg
                width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("mt-2 shrink-0", tone.text)}
              >
                <path d="M5 12l5 5 9-10" />
              </svg>
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* First step card */}
      <div
        className={cn(
          "tf-paper flex w-[196px] flex-col gap-2.5 rounded-xl border-2 border-dashed bg-white px-[18px] py-5 shadow-[0_16px_28px_-18px_rgb(43_33_40/0.5)] xl:absolute xl:left-[452px] xl:top-[30px] xl:min-h-[236px]",
          tone.edge
        )}
        style={slide("translateX(-140px)", "rotate(-3deg)", "0.31s")}
      >
        <span className={cn("font-mono text-[11px] font-semibold uppercase tracking-[0.14em]", tone.text)}>
          First step
        </span>
        <svg
          width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={tone.text}
        >
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4M8 15h3" />
        </svg>
        <span className="text-[15px] font-bold leading-snug text-ink">A one-to-one consultation</span>
        <span className="text-[13px] leading-normal text-mutedInk">Our team calls you to find a time that suits you.</span>
        <Link
          href="/contact"
          className={cn("mt-auto inline-flex min-h-[36px] items-center text-[13.5px] font-bold hover:underline", tone.text)}
        >
          Book a consultation →
        </Link>
      </div>
    </div>
  );
}
