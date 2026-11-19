import { FootprintPath } from "./footprint-path";
import { ShareReviewLink } from "./share-review-link";

/** Shown instead of the spotlight while a page has no published reviews: an invitation, not a review. */
export function ReviewPlaceholder({ shareHref }: { shareHref: string }) {
  return (
    <div className="relative px-4 sm:px-10">
      <FootprintPath steps={3} className="pointer-events-none absolute inset-x-0 bottom-0 h-[60px]" />
      <div className="relative flex justify-center pb-14">
        <div className="review-card grid w-full max-w-[340px] justify-items-center gap-2 rounded-3xl p-6 text-center">
          <p className="font-serif text-lg italic text-ink">Your story could be the first one here.</p>
          <p className="text-sm text-mutedInk">Tell other families what your time with us was like.</p>
          {/* The button's own footprints replace the card's corner footprints */}
          <div className="mt-3">
            <ShareReviewLink href={shareHref} />
          </div>
        </div>
      </div>
    </div>
  );
}
