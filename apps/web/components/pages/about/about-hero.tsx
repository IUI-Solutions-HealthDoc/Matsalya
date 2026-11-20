/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowDown, Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import type { GalleryImage } from "@/components/pages/photo-gallery";
import type { PageData } from "@/lib/pages";
import { cn } from "@/lib/utils";

const TICKS = ["ART Act registered", "In-house embryology lab", "One familiar team"];

// On wide screens the photo fills the right side, fading in from the left and out at the top and
// bottom. On phones it sits faintly behind the text, fading at the top and bottom only.
const FADE_SIDES = "linear-gradient(90deg, transparent 0%, rgba(0,0,0,.6) 28%, #000 58%)";
const FADE_ENDS = "linear-gradient(180deg, transparent 0%, #000 22%, #000 62%, transparent 100%)";
const PHOTO_FADE = {
  "--fade-wide": `${FADE_SIDES}, ${FADE_ENDS}`,
  "--fade-narrow": FADE_ENDS,
} as CSSProperties;
const PHOTO_MASK =
  "[mask-image:var(--fade-narrow)] [-webkit-mask-image:var(--fade-narrow)] md:[mask-image:var(--fade-wide)] md:[-webkit-mask-image:var(--fade-wide)] [mask-composite:intersect] [-webkit-mask-composite:source-in]";

/**
 * The About header. The title and intro come from Admin → Pages; the page's first gallery photo fills
 * the right side, fading into the pink background.
 */
export function AboutHero({ page, photo }: { page: PageData; photo?: GalleryImage }) {
  return (
    <header className="relative flex items-center overflow-hidden bg-gradient-to-b from-blush via-blush/60 to-white pb-14 pt-32 md:min-h-[700px] md:pb-28 md:pt-40">
      {photo && (
        <img
          src={photo.url}
          alt=""
          aria-hidden="true"
          style={PHOTO_FADE}
          className={cn(
            "absolute inset-y-0 right-0 h-full w-full object-cover object-[62%_28%] opacity-30 md:w-[58%] md:opacity-90",
            PHOTO_MASK
          )}
        />
      )}
      {/* A soft pink glow over the photo's top right */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_60%_at_100%_30%,rgba(246,220,230,.35),transparent_70%)]"
      />

      <div className="container relative mx-auto max-w-[1120px] px-6">
        <h1 className="max-w-[14ch] text-[42px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink sm:text-6xl lg:text-[68px]">
          {page.title}
        </h1>
        {page.body && (
          <RichTextRenderer
            content={page.body}
            className="mt-6 max-w-[40rem] !text-lg text-ink/80 sm:!text-xl [&_p]:!leading-relaxed"
          />
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/contact" className={buttonVariants({ size: "lg" })}>
            Book Your Consultation
          </Link>
          <a
            href="#values"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "rounded-full border-line bg-white")}
          >
            What we stand for
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
        <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-mutedInk">
          {TICKS.map((tick) => (
            <li key={tick} className="flex items-center gap-2">
              <Check className="h-4 w-4 text-rose" aria-hidden="true" />
              {tick}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
