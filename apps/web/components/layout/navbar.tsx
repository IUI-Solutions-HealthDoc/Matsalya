/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { SITE, formatPhoneHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { SiteSettingsData } from "@/components/settings/types";

const NAV_LINKS = [
  { href: "/treatments", label: "Treatments" },
  { href: "/second-opinion", label: "Second Opinion" },
  { href: "/success-stories", label: "Stories" },
  { href: "/facility", label: "Facility" },
  { href: "/about", label: "About" },
  { href: "/faqs", label: "FAQs" },
  { href: "/blog", label: "Blog" },
];

interface NavbarProps {
  settings?: SiteSettingsData | null;
}

/** Floating pill navbar that sticks to the top of public pages. */
export function Navbar({ settings }: NavbarProps) {
  const hospitalName = settings?.hospital_name || SITE.name;
  const phoneDisplay = settings?.phone || SITE.phoneDisplay;
  const phoneHref = formatPhoneHref(phoneDisplay);
  const logoUrl = settings?.logo_media?.url;

  return (
    <nav className="sticky top-3 z-50 w-full px-3 sm:px-6">
      <div className="relative mx-auto w-full max-w-[1120px] flex items-center justify-between gap-2 sm:gap-4 rounded-full border border-line bg-white/95 px-4 sm:px-6 py-2 shadow-sm backdrop-blur-md">
        {/* Brand Logo & Name */}
        <Link href="/" className="flex items-center gap-2 sm:gap-2.5 font-bold text-xl text-rose shrink min-w-0 group">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={hospitalName}
              className="h-8 sm:h-9 w-auto max-w-[120px] sm:max-w-[160px] object-contain transition-transform group-hover:scale-105 shrink-0"
            />
          ) : (
            <Image
              src="/favicon.png"
              alt={hospitalName}
              width={36}
              height={36}
              className="h-8 sm:h-9 w-8 sm:w-9 object-contain transition-transform group-hover:scale-105 shrink-0"
              priority
            />
          )}
          <span
            className={cn(
              "font-bold text-base sm:text-lg lg:text-xl tracking-tight text-rose truncate max-w-[130px] sm:max-w-[220px] md:max-w-[280px]",
              logoUrl ? "hidden sm:inline-block" : "inline-block"
            )}
            title={hospitalName}
          >
            {hospitalName}
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-semibold text-ink">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap hover:text-rose transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Actions (Phone, CTA, Mobile Menu) */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <a
            href={phoneHref}
            className="hidden sm:inline-block whitespace-nowrap text-sm font-bold text-rose px-2 hover:underline"
          >
            {phoneDisplay}
          </a>
          <Link
            href="/contact"
            className={cn(buttonVariants({ size: "md" }), "hidden md:inline-flex")}
          >
            Book Your Consultation
          </Link>
          <div className="lg:hidden">
            <MobileMenu links={NAV_LINKS} />
          </div>
        </div>
      </div>
    </nav>
  );
}
