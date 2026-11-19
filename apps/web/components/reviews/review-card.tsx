import { HeartRating } from "@/components/common/heart-rating";
import type { ReviewItem } from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { Footprint } from "./footprint";

interface ReviewCardProps {
  review: ReviewItem;
  blue: boolean; // cards alternate pink and blue
  spotlight: boolean; // the middle card: full colour, slightly larger, with the hover effect
}

export function ReviewCard({ review, blue, spotlight }: ReviewCardProps) {
  return (
    <figure
      className={cn(
        "review-card group relative grid w-full min-w-0 content-start gap-2.5 rounded-3xl p-5 pb-12 text-left transition duration-500 ease-out motion-reduce:transition-none sm:p-6 sm:pb-12",
        blue && "is-blue",
        spotlight
          ? "hover:-translate-y-2 hover:shadow-[0_26px_44px_-22px_rgb(var(--s)/0.6)] md:scale-[1.04] md:hover:scale-[1.04]"
          : "scale-[0.86] opacity-55 saturate-[0.7]"
      )}
    >
      <span aria-hidden className="h-3.5 font-serif text-[40px] leading-[0.5] text-[rgb(var(--s)/0.45)] transition-colors group-hover:text-[rgb(var(--s))]">
        &ldquo;
      </span>
      <blockquote className="whitespace-pre-line break-words font-serif text-[15.5px] italic leading-relaxed text-ink">
        {review.body}
      </blockquote>
      <figcaption className="pr-10 text-[13.5px] font-semibold text-[rgb(var(--s))]">
        {review.display_name}
        {review.rating ? (
          <HeartRating value={review.rating} className="mt-1 flex text-[rgb(var(--s)/0.6)]" />
        ) : null}
      </figcaption>
      {/* A tiny pair of footprints; on hover of the spotlight card they take a step */}
      <span aria-hidden className="absolute bottom-4 right-[18px] flex gap-[3px] text-[rgb(var(--s)/0.3)]">
        <Footprint className="h-[21px] w-[13px] transition-transform duration-300 group-hover:-translate-y-1" />
        <Footprint className="h-[21px] w-[13px] -translate-y-[7px] -scale-x-100" />
      </span>
    </figure>
  );
}
