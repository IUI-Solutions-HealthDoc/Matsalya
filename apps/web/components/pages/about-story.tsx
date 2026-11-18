/* eslint-disable @next/next/no-img-element */
import type { GalleryImage } from "@/components/pages/photo-gallery";
import { Section } from "@/components/ui/section";

const STATEMENT = "text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px] lg:text-[38px]";
const BODY = "text-[17px] leading-relaxed text-[#3B2F37] sm:text-lg";

// The photo sits faintly behind the text, fading in from the top and out at the bottom.
const PHOTO_MASK =
  "[mask-image:linear-gradient(180deg,transparent_0,#000_220px,#000_calc(100%_-_100px),transparent_100%)] [-webkit-mask-image:linear-gradient(180deg,transparent_0,#000_220px,#000_calc(100%_-_100px),transparent_100%)]";

/** "Who we are": a short statement over a soft pink-to-blue band, with the page's first photo faded in. */
export function AboutWhoWeAre({ photo }: { photo?: GalleryImage }) {
  return (
    <section className="relative overflow-hidden pb-[90px] pt-[70px]">
      {photo && (
        <img
          src={photo.url}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className={`absolute inset-0 h-full w-full object-cover opacity-20 ${PHOTO_MASK}`}
        />
      )}
      <div className="container relative mx-auto max-w-[1120px] px-6">
        <div className="max-w-[540px]">
          <span className="eyebrow mb-3.5 block">Who we are</span>
          <h2 className={STATEMENT}>One team, under one roof.</h2>
          <p className={`mt-4 ${BODY}`}>
            We are a team of fertility specialists, embryologists, nurses and counsellors who work together
            under one roof. From your first consultation to your pregnancy test, you see the same familiar
            faces, and you always know who to call when you have a question.
          </p>
        </div>
      </div>
    </section>
  );
}

/** "Our approach": heading on the left, explanation on the right (stacked on small screens). */
export function AboutApproach() {
  return (
    <Section tone="blush">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-16">
        <div>
          <span className="eyebrow mb-3.5 block">Our approach</span>
          <h2 className={`${STATEMENT} max-w-[15ch]`}>We start by listening.</h2>
        </div>
        <p className={BODY}>
          Every person&apos;s fertility story is different, so we never offer a one-size-fits-all package.
          We start by listening, run only the tests that are needed, and then explain your options in plain
          words, including realistic chances of success. You decide, with our honest advice to guide you.
        </p>
      </div>
    </Section>
  );
}
