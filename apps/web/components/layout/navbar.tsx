import Link from "next/link";
import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/treatments", label: "Treatments" },
  { href: "/second-opinion", label: "Second Opinion" },
  { href: "/success-stories", label: "Stories" },
  { href: "/facility", label: "Facility" },
  { href: "/about", label: "About" },
  { href: "/faqs", label: "FAQs" },
  { href: "/blog", label: "Blog" },
];

/** Floating pill navbar that sticks to the top of public pages. */
export function Navbar() {
  return (
    <nav className="sticky top-3 z-50 w-full px-4 sm:px-6">
      <div className="relative mx-auto w-full max-w-[1120px] flex items-center justify-between gap-4 rounded-full border border-line bg-white/95 px-5 sm:px-6 py-2 shadow-sm backdrop-blur-md">
        {/* Brand Logo & Name */}
        <Link href="/" className="flex items-center gap-2.5 font-bold text-xl text-rose shrink-0 group">
          <Image
            src="/favicon.png"
            alt="Matsalya IVF Hospital"
            width={36}
            height={36}
            className="h-9 w-9 object-contain transition-transform group-hover:scale-105"
            priority
          />
          <span className="font-bold text-xl tracking-tight text-rose">{SITE.name}</span>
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
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={SITE.phoneHref}
            className="hidden sm:inline-block whitespace-nowrap text-sm font-bold text-rose px-2 hover:underline"
          >
            {SITE.phoneDisplay}
          </a>
          <Link
            href="/contact"
            className={cn(buttonVariants({ size: "sm" }), "hidden md:inline-flex rounded-full px-5")}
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
