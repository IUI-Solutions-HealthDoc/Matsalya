/* eslint-disable @next/next/no-img-element -- media comes from R2/MinIO, same as the blog */
import { HeartPulse } from "lucide-react";
import type { TreatmentImageData } from "@/lib/treatments";
import { cn } from "@/lib/utils";

interface TreatmentImageProps {
  image: TreatmentImageData | null | undefined;
  /** Use "" when the image is decorative (e.g. a card that already shows the title). */
  alt: string;
  /** Load straight away; use for the image at the top of the page. */
  priority?: boolean;
  className?: string;
}

/** Treatment photo with a soft placeholder when there is none. */
export function TreatmentImage({ image, alt, priority, className }: TreatmentImageProps) {
  if (!image) {
    return (
      <div className={cn("flex items-center justify-center bg-blush", className)} aria-hidden="true">
        <HeartPulse className="h-10 w-10 text-rose/50" />
      </div>
    );
  }
  return (
    <img
      src={image.url}
      alt={alt}
      width={image.width ?? undefined} // known size stops the page jumping while it loads
      height={image.height ?? undefined}
      loading={priority ? "eager" : "lazy"}
      className={cn("object-cover", className)}
    />
  );
}
