"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import type { ReviewItem } from "@/lib/reviews";
import { FootprintPath } from "./footprint-path";
import { ReviewCard } from "./review-card";

const ARROW =
  "grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-rose hover:text-rose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/40";

/**
 * Three reviews in a row along a footprint path: the middle one in full colour, the two beside it
 * smaller and faded. The arrows move everyone one step. On phones only the middle review shows.
 */
export function ReviewSpotlight({ reviews }: { reviews: ReviewItem[] }) {
  // How many steps the row has moved (not wrapped), so the colours keep alternating even when
  // the row wraps round from the last review to the first
  const [step, setStep] = useState(0);
  const count = reviews.length;
  const at = (offset: number) => (((step + offset) % count) + count) % count;
  const isBlue = (offset: number) => Math.abs(step + offset) % 2 === 1;
  // Side cards only when there are enough reviews to fill them without repeating
  const offsets = count >= 3 ? [-1, 0, 1] : [0];

  return (
    <div>
      <div className="relative px-4 sm:px-10">
        <FootprintPath steps={3} className="pointer-events-none absolute inset-x-0 bottom-0 h-[60px]" />
        <div className="relative flex min-h-[300px] items-center justify-center gap-3.5 pb-14" aria-live="polite">
          {offsets.map((offset) => {
            const index = at(offset);
            return (
              <div key={offset} className={offset ? "hidden w-[min(32%,300px)] md:block" : "w-full max-w-[340px] md:w-[min(32%,300px)]"}>
                <ReviewCard review={reviews[index]} blue={isBlue(offset)} spotlight={offset === 0} />
              </div>
            );
          })}
        </div>
      </div>

      {count > 1 && (
        <div className="mt-2 flex justify-center gap-2.5">
          <button type="button" className={ARROW} onClick={() => setStep((s) => s - 1)} aria-label="Previous review">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button type="button" className={ARROW} onClick={() => setStep((s) => s + 1)} aria-label="Next review">
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
