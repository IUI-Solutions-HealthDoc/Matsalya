"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { ScrollReveal } from "@/components/common/scroll-reveal";
import type { ReviewItem } from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { FootprintPath } from "./footprint-path";
import { ReviewCard } from "./review-card";

const ARROW =
  "grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-rose hover:text-rose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/40";

/**
 * Three reviews in a row along a footprint path: the middle one in full colour, the two beside it
 * smaller and faded. Every review stays on the page and slides between places, so with → the right
 * review comes forward into the middle while the middle one steps back. On phones only the middle shows.
 */
export function ReviewSpotlight({ reviews }: { reviews: ReviewItem[] }) {
  // How many steps the row has moved (not wrapped), so each card keeps its colour as it moves
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(0); // the last arrow: 1, -1, or 0 before any press
  const [paused, setPaused] = useState(false);
  const count = reviews.length;
  const showSides = count >= 3; // side cards only when there are enough reviews to fill them
  const half = Math.floor((count - 1) / 2);

  /** A review's place relative to the middle (0), e.g. -1 left, 1 right; further ones are hidden. */
  const placeOf = (index: number, atStep: number) => ((((index - atStep) % count) + count + half) % count) - half;

  function move(by: number) {
    setDirection(by);
    setStep((s) => s + by);
  }

  useEffect(() => {
    if (count <= 1 || paused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setDirection(1);
      setStep((s) => s + 1);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [count, paused, step]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="relative px-4 sm:px-10">
        <FootprintPath steps={3} className="pointer-events-none absolute inset-x-0 bottom-0 h-[60px]" />
        <div className="relative grid min-h-[300px] grid-cols-1 items-center pb-14" aria-live="polite">
          {reviews.map((review, index) => {
            const place = placeOf(index, step);
            // Wrapping round the end of the list: jump without sliding across the row, just fade in
            const wrapped = direction !== 0 && place !== placeOf(index, step - direction) - direction;
            const shown = place === 0 || (showSides && Math.abs(place) === 1);
            const x: CSSProperties = { transform: `translateX(calc(${Math.max(-2, Math.min(2, place))} * (100% + 14px)))` };
            const revealVariant =
              place === 0 ? "zoom-in" : place < 0 ? "slide-right" : "slide-left";
            const revealDelay = place === 0 ? 0 : 140;
            return (
              <div
                key={review.id}
                style={x}
                inert={!shown}
                aria-hidden={!shown}
                className={cn(
                  "col-start-1 row-start-1 w-full max-w-[340px] justify-self-center md:w-[min(32%,300px)]",
                  "review-slide", // speed: --review-speed in globals.css
                  place === 0 ? "z-10" : "pointer-events-none md:pointer-events-auto",
                  !shown && "!pointer-events-none opacity-0",
                  shown && place !== 0 && "opacity-0 md:opacity-100", // phones: middle only
                  wrapped && "animate-review-fade-in !transition-none"
                )}
              >
                <ScrollReveal variant={revealVariant} delay={revealDelay} duration={650}>
                  <ReviewCard review={review} blue={Math.abs(step + place) % 2 === 1} spotlight={place === 0} />
                </ScrollReveal>
              </div>
            );
          })}
        </div>
      </div>

      {count > 1 && (
        <ScrollReveal variant="fade-up" delay={160}>
          <div className="mt-2 flex justify-center gap-2.5">
            <button type="button" className={ARROW} onClick={() => move(-1)} aria-label="Previous review">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button type="button" className={ARROW} onClick={() => move(1)} aria-label="Next review">
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </ScrollReveal>
      )}
    </div>
  );
}
