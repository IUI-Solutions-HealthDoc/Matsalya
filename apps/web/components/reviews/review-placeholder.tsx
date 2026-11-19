import { Footprint } from "./footprint";
import { FootprintPath } from "./footprint-path";

const LINK =
  "inline-flex min-h-11 items-center text-sm font-semibold text-rose underline underline-offset-4 hover:text-rose-hover";

/** Shown instead of the spotlight while a page has no published reviews: an invitation, not a review. */
export function ReviewPlaceholder({ shareHref }: { shareHref: string }) {
  return (
    <div className="relative px-4 sm:px-10">
      <FootprintPath steps={3} className="pointer-events-none absolute inset-x-0 bottom-0 h-[60px]" />
      <div className="relative flex justify-center pb-14">
        <div className="review-card relative grid w-full max-w-[340px] justify-items-center gap-2 rounded-3xl p-6 pb-12 text-center">
          <p className="font-serif text-lg italic text-ink">Your story could be the first one here.</p>
          <p className="text-sm text-mutedInk">Tell other families what your time with us was like.</p>
          <a href={shareHref} className={LINK}>
            Share your experience
          </a>
          <span aria-hidden className="absolute bottom-4 right-[18px] flex gap-[3px] text-[rgb(var(--s)/0.3)]">
            <Footprint className="h-[21px] w-[13px]" />
            <Footprint className="h-[21px] w-[13px] -translate-y-[7px] -scale-x-100" />
          </span>
        </div>
      </div>
    </div>
  );
}
