/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { GalleryImage } from "@/components/pages/photo-gallery";
import type { Accreditation } from "@/components/settings/types";
import { Section } from "@/components/ui/section";
import { cn } from "@/lib/utils";

interface AboutVerifyProps {
  photos: GalleryImage[]; // up to three Facility page photos
  artRegistrationNo: string;
  accreditations: Accreditation[] | null;
}

/**
 * A slim link to the Facility page with up to three of its photos, then the registration details from
 * Site Settings as mono figures (like the homepage numbers), so visitors can check them for themselves.
 */
export function AboutVerify({ photos, artRegistrationNo, accreditations }: AboutVerifyProps) {
  const items = [
    { name: "ART registration", number: artRegistrationNo },
    ...(accreditations ?? []).filter((a) => a.name?.trim()),
  ];

  return (
    <Section spacing="md">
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
        <Link href="/facility" className="font-semibold text-rose hover:underline">
          See our facility →
        </Link>
      </div>

      <div className="mt-10 border-t border-line pt-8">
        <span className="eyebrow mb-2 block">Registered &amp; accredited</span>
        <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Care you can verify</h2>
        <ul className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <li key={`${item.name}-${item.number}`} className="min-w-0">
              <strong
                className={cn(
                  "block break-words font-mono text-xl font-semibold sm:text-2xl",
                  i % 2 ? "text-sky-ink" : "text-rose"
                )}
              >
                {item.number || "—"}
              </strong>
              <span className="text-sm text-mutedInk">{item.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
