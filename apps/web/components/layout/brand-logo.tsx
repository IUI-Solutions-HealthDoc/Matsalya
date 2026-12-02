"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  logoUrl?: string | null;
  hospitalName?: string;
  className?: string;
  priority?: boolean;
}

/**
 * Universal Brand Logo component.
 * Displays the dynamic hospital logo if available, with an automatic
 * fail-safe fallback to the default static emblem (/favicon.png) to prevent
 * broken image icons or UI layout breakage.
 */
export function BrandLogo({
  logoUrl,
  hospitalName = "Matsalya IVF Hospital",
  className,
  priority = false,
}: BrandLogoProps) {
  const [hasError, setHasError] = useState(false);

  // If a valid custom logo URL exists and hasn't failed to load, render it
  if (logoUrl && !hasError) {
    return (
      <img
        src={logoUrl}
        alt=""
        aria-hidden="true"
        onError={() => setHasError(true)}
        className={cn(
          "h-8 sm:h-9 w-auto max-w-[120px] sm:max-w-[160px] object-contain transition-transform group-hover:scale-105 shrink-0",
          className
        )}
      />
    );
  }

  // Default brand logo: clean, colorful emblem from /favicon.png
  return (
    <Image
      src="/favicon.png"
      alt=""
      aria-hidden="true"
      width={36}
      height={36}
      priority={priority}
      // A caller's size replaces the default one entirely: mixing them (e.g. its h-full with the
      // default sm:h-9) drew the square logo squeezed, 30×36
      className={cn(
        "object-contain transition-transform group-hover:scale-105 shrink-0",
        className ?? "h-8 w-8 sm:h-9 sm:w-9"
      )}
    />
  );
}
