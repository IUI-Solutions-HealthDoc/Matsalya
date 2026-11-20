/* eslint-disable @next/next/no-img-element */
import type { components } from "@packages/api-client";

export type GalleryImage = components["schemas"]["GalleryImage"];

/** A page's gallery photos (About, Facility) in a responsive grid, with optional captions. */
export function PhotoGallery({ images }: { images: GalleryImage[] }) {
  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {images.map((image) => (
        <li key={image.url} className="min-w-0">
          <figure className="overflow-hidden rounded-3xl border border-line bg-white shadow-xs">
            <div className="aspect-[4/3] w-full bg-blush">
              <img
                src={image.url}
                alt={image.alt_text || image.caption || ""}
                width={image.width ?? undefined}
                height={image.height ?? undefined}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
            {image.caption && (
              <figcaption className="px-5 py-3.5 text-sm font-semibold text-ink">{image.caption}</figcaption>
            )}
          </figure>
        </li>
      ))}
    </ul>
  );
}
