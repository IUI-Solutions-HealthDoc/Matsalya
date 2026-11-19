/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import type { GalleryImage } from "@/components/pages/photo-gallery";
import type { PageData } from "@/lib/pages";
import { cn } from "@/lib/utils";

const TICKS = ["ART Act registered", "In-house embryology lab", "One familiar team"];

// The photo fades in from the left and out at the right, like a watermark
const PHOTO_MASK =
  "[mask-image:linear-gradient(90deg,transparent,#000_45%,#000_75%,transparent)] [-webkit-mask-image:linear-gradient(90deg,transparent,#000_45%,#000_75%,transparent)]";

/**
 * The About header. The title and intro come from Admin → Pages; the page's first gallery photo shows
 * faintly on the right (the only photo on the page).
 */
export function AboutHero({ page, photo }: { page: PageData; photo?: GalleryImage }) {
  return (
    <header className="relative overflow-hidden bg-gradient-to-b from-blush to-white pb-16 pt-28 sm:pb-20 sm:pt-32">
      {photo && (
        <img
          src={photo.url}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full object-cover opacity-[0.12] md:left-[45%] md:w-[55%] md:opacity-25 ${PHOTO_MASK}`}
        />
      )}
      <div className="container relative mx-auto max-w-[1120px] px-6">
        <span className="eyebrow mb-3 block">About Matsalya</span>
        <h1 className="max-w-[16ch] text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
          {page.title}
        </h1>
        {page.body && (
          <RichTextRenderer
            content={page.body}
            className="mt-5 max-w-[56ch] !text-lg text-mutedInk [&_p]:!leading-relaxed"
          />
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/contact" className={buttonVariants()}>
            Book Your Consultation
          </Link>
          <a href="#values" className={cn(buttonVariants({ variant: "outline" }), "rounded-full border-line bg-white")}>
            What we stand for ↓
          </a>
        </div>
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-mutedInk">
          {TICKS.map((tick) => (
            <li key={tick} className="flex items-center gap-1.5">
              <Check className="h-4 w-4 text-rose" aria-hidden="true" />
              {tick}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
