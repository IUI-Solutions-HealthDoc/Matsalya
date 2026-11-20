/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { GalleryImage } from "@/components/pages/photo-gallery";
import { Section } from "@/components/ui/section";
import { cn } from "@/lib/utils";

/** A slim link to the Facility page with up to three of its photos. */
export function AboutFacilityStrip({ photos }: { photos: GalleryImage[] }) {
  return (
    <Section spacing="md" className="pb-0 sm:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white px-5 py-5 sm:px-6">
        {photos.length > 0 && (
          <div className="flex shrink-0 -space-x-3">
            {photos.map((photo, i) => (
              <img
                key={photo.url}
                src={photo.url}
                alt={photo.alt_text ?? ""}
                loading="lazy"
                className={cn(
                  "h-16 w-16 rounded-2xl object-cover ring-4 ring-white sm:h-20 sm:w-20",
                  i % 2 ? "rotate-3" : "-rotate-3"
                )}
              />
            ))}
          </div>
        )}
        <b className="min-w-0 flex-1 text-lg text-ink">Calm rooms and a modern lab. Take a look before your first visit.</b>
        <Link href="/facility" className="inline-flex min-h-9 items-center font-semibold text-rose hover:underline">
          See our facility →
        </Link>
      </div>
    </Section>
  );
}
