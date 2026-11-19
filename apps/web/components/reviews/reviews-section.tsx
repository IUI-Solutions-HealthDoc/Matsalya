import type { ReviewItem } from "@/lib/reviews";
import { ReviewPlaceholder } from "./review-placeholder";
import { ReviewSpotlight } from "./review-spotlight";
import { ShareReviewLink } from "./share-review-link";
import { ShareReviewModal } from "./share-review-modal";

const SHARE_REVIEW_HASH = "#share-review"; // e.g. /about#share-review opens the form

interface ReviewsSectionProps {
  reviews: ReviewItem[];
  eyebrow: string;
  title: string;
  background?: string; // "bg-transparent" lets a page's own background show through
}

/**
 * Patient reviews on the Homepage and About page: the spotlight along the footprint path, and a link
 * that opens the review form. With no reviews yet (or the API down), an invitation card shows instead.
 */
export function ReviewsSection({
  reviews,
  eyebrow,
  title,
  background = "bg-white",
}: ReviewsSectionProps) {
  return (
    <>
      <section className={`overflow-hidden py-16 text-center sm:py-20 ${background}`}>
        <div className="container mx-auto max-w-[1120px] px-4 sm:px-6">
          <span className="eyebrow mb-2 block">{eyebrow}</span>
          <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {title}
          </h2>
          <p className="mt-3 text-sm text-mutedInk">
            Reviews from patients, checked by our team before they&rsquo;re
            published.
          </p>

          <div className="mt-8">
            {reviews.length > 0 ? (
              <>
                <ReviewSpotlight reviews={reviews} />
                <div className="mt-7">
                  <ShareReviewLink href={SHARE_REVIEW_HASH} />
                </div>
              </>
            ) : (
              <ReviewPlaceholder shareHref={SHARE_REVIEW_HASH} />
            )}
          </div>
        </div>
      </section>
      {/* Outside the section, so the form doesn't inherit its centred text */}
      <ShareReviewModal hash={SHARE_REVIEW_HASH} />
    </>
  );
}
