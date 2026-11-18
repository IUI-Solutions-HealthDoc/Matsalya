"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { SITE, formatPhoneHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { SiteSettingsData } from "@/components/settings/types";

// Primary desktop navigation links (Facility, FAQs, and Blog moved to footer)
const NAV_LINKS = [
  { href: "/treatments", label: "Treatments" },
  { href: "/second-opinion", label: "Second Opinion" },
  { href: "/success-stories", label: "Stories" },
  { href: "/about", label: "About" },
];

// Expanded navigation links for mobile drawer menu
const MOBILE_NAV_LINKS = [
  ...NAV_LINKS,
  { href: "/facility", label: "Facility" },
  { href: "/faqs", label: "FAQs" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact Us" },
];

interface NavbarProps {
  settings?: SiteSettingsData | null;
}

/**
 * Modern 3-piece header layout matching reference design:
 * - Brand logo & name on the left
 * - Freestanding floating pill navigation capsule in the center
 * - Standalone pill CTA ("Book Your Consultation") on the right
 *
 * Fixed overlay at page top with transparent background;
 * adds full-width frosted glass backdrop blur on scroll with no border to prevent content clash.
 */
export function Navbar({ settings }: NavbarProps) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const hospitalName = settings?.hospital_name || SITE.name;
  const phoneDisplay = settings?.phone || SITE.phoneDisplay;
  const phoneHref = formatPhoneHref(phoneDisplay);
  const logoUrl = settings?.logo_media?.url;

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 w-full transition-all duration-300 border-none",
        isScrolled
          ? "bg-white/85 backdrop-blur-md py-2.5 sm:py-3"
          : "bg-transparent py-3 sm:py-4"
      )}
    >
      <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Left: Brand Logo & Name */}
        <Link
          href="/"
          className="flex items-center gap-2 sm:gap-2.5 font-bold text-xl text-ink shrink min-w-0 group"
          title={hospitalName}
        >
          <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-white p-1 shadow-2xs border border-line/40 flex items-center justify-center shrink-0">
            <BrandLogo
              logoUrl={logoUrl}
              hospitalName={hospitalName}
              priority
              className="h-full w-full object-contain"
            />
          </div>
          <span className="font-bold text-base sm:text-lg lg:text-xl tracking-tight text-ink group-hover:text-rose transition-colors truncate max-w-[160px] sm:max-w-[240px] md:max-w-[280px]">
            {hospitalName}
          </span>
        </Link>

        {/* Center: Freestanding Floating Pill Navigation Capsule (matches reference) */}
        <div
          className={cn(
            "hidden lg:flex items-center gap-6 xl:gap-8 rounded-full px-7 py-2.5 transition-all duration-300",
            isScrolled
              ? "bg-transparent border-transparent shadow-none"
              : "bg-white/90 border border-line/70 shadow-sm backdrop-blur-md"
          )}
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap text-sm font-semibold text-ink/80 hover:text-rose transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Right: Actions (Phone, Standalone Pill CTA, Mobile Menu) */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <a
            href={phoneHref}
            className="hidden xl:inline-block whitespace-nowrap text-xs font-bold text-rose px-2 hover:underline"
          >
            {phoneDisplay}
          </a>
          <Link
            href="/contact"
            className="hidden md:inline-flex items-center justify-center rounded-full bg-black hover:bg-neutral-800 text-white px-5 sm:px-6 py-2.5 text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
          >
            Book Your Consultation
          </Link>
          <div className="lg:hidden">
            <MobileMenu links={MOBILE_NAV_LINKS} />
          </div>
        </div>
      </div>
    </header>
  );
}
