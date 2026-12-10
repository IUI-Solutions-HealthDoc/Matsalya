"use client";

import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { Knob } from "./so-knob";

// Desktop only (`.so-piece` in globals.css): where each loose piece lies (x, y, tilt in degrees).
// Placed, it goes to its corner of the 380 × 280 board on the right.
const LOOSE = [
  [0, 40, -8],
  [220, 28, 6],
  [16, 200, 5],
  [244, 188, -7],
];

const spot = (i: number) =>
  ({
    "--x": `${LOOSE[i][0]}px`,
    "--y": `${LOOSE[i][1]}px`,
    "--r": `${LOOSE[i][2]}deg`,
    "--sx": `calc(100% - 380px + ${(i % 2) * 190}px)`,
    "--sy": `${40 + Math.floor(i / 2) * 140}px`,
    zIndex: 4 - i, // on phones each piece's bump sits over the next one
  }) as CSSProperties;

/**
 * "Is this for you?" as a puzzle: each worry is a loose piece; clicking it snaps it into the board
 * (on phones, in place) and it shows what we do. With all four placed, the full picture links to the form.
 */
export function ReasonsPuzzle({ reasons }: { reasons: { title: string; detail: string }[] }) {
  const [placed, setPlaced] = useState(() => reasons.map(() => false));
  const count = placed.filter(Boolean).length;
  const toggle = (i: number) => setPlaced((p) => p.map((v, j) => (j === i ? !v : v)));

  return (
    <div className="relative lg:h-[380px]">
      <p className="mb-4 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-mutedInk">
        Click a worry to see what we do
      </p>
      {/* Desktop only: dashed outlines show where each piece goes, and where a placed piece was lying */}
      {reasons.map((reason, i) => (
        <div key={`ghost-${reason.title}`} aria-hidden="true" className="hidden lg:block">
          <div
            style={{ ...spot(i), zIndex: 0 }}
            className={cn(
              "absolute left-[var(--sx)] top-[var(--sy)] flex h-[140px] w-[190px] flex-col items-center justify-center rounded-xl border-2 border-dashed font-mono text-[11px] font-semibold uppercase tracking-[0.12em]",
              i % 2 ? "border-[#A9C8E0] bg-sky/60 text-sky-ink/70" : "border-[#E2A9C1] bg-blush/60 text-rose/70"
            )}
          >
            <span className="text-3xl font-bold leading-none">?</span>
            <span className="mt-2">Answer {String(i + 1).padStart(2, "0")}</span>
          </div>
          <div
            style={{ ...spot(i), zIndex: 0 }}
            className={cn(
              "absolute left-[var(--x)] top-[var(--y)] flex h-[140px] w-[190px] rotate-[var(--r)] items-center justify-center rounded-xl border-2 border-dashed border-line font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-mutedInk transition-opacity duration-500",
              // Gone again once the picture is complete: the message takes their place
              placed[i] && count < reasons.length ? "opacity-100" : "opacity-0"
            )}
          >
            ✓ Placed
          </div>
        </div>
      ))}
      <p className="absolute right-0 top-0 hidden w-[380px] font-mono text-xs font-semibold uppercase tracking-[0.12em] text-mutedInk lg:block">
        Your full picture · {count}/4
      </p>

      <div className="grid">
        {reasons.map((reason, i) => {
          const isPlaced = placed[i];
          const blue = i % 2 === 1;
          return (
            <button
              key={reason.title}
              type="button"
              aria-pressed={isPlaced}
              onClick={() => toggle(i)}
              style={spot(i)}
              className={cn(
                "so-piece relative flex min-h-[84px] flex-col gap-1 rounded-xl px-5 py-4 text-left transition-colors duration-300 lg:h-[140px]",
                isPlaced && "is-placed text-white",
                isPlaced ? (blue ? "bg-sky-ink" : "bg-rose") : blue ? "bg-sky-2 text-ink" : "bg-blush-2 text-ink"
              )}
            >
              <Knob side="bottom" className={cn(i < 3 ? "block" : "hidden", isPlaced && i >= 2 ? "lg:hidden" : "lg:block")} />
              <Knob side="right" className={cn("hidden", (!isPlaced || !blue) && "lg:block")} />
              <span className="relative font-mono text-[10px] font-semibold uppercase tracking-[0.12em] opacity-80">
                {isPlaced ? "What we do" : `Worry ${String(i + 1).padStart(2, "0")}`}
              </span>
              <span className={cn("relative text-[15px] font-semibold leading-snug", isPlaced && "hidden")}>
                &ldquo;{reason.title}&rdquo;
              </span>
              <span className={cn("relative text-[13.5px] leading-snug", !isPlaced && "hidden")}>{reason.detail}</span>
            </button>
          );
        })}
      </div>

      <div role="status" className="lg:absolute lg:left-0 lg:top-[150px] lg:w-[440px]">
        {count === reasons.length && (
          <a
            href="#request-review"
            className="mt-8 flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white animate-in fade-in zoom-in-95 duration-500 motion-reduce:animate-none lg:mt-0"
          >
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
              <path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z" fill="#F2CFDD" />
            </svg>
            <span>
              <b className="block">That&apos;s the full picture.</b>
              <span className="text-sm text-white/85">Let&apos;s look at it together. Request a review →</span>
            </span>
          </a>
        )}
      </div>
      {count > 0 && (
        <button
          type="button"
          onClick={() => setPlaced(reasons.map(() => false))}
          className="mt-4 inline-flex min-h-9 items-center rounded-full border-[1.5px] border-line bg-white px-3.5 font-mono text-xs font-semibold text-mutedInk hover:bg-blush lg:absolute lg:bottom-0 lg:right-0 lg:mt-0"
        >
          ↺ Scatter again
        </button>
      )}
    </div>
  );
}
