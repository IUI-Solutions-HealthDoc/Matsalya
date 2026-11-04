import Link from "next/link";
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
    <nav className="sticky top-3 z-50 px-4 md:px-6">
      <div className="relative mx-auto max-w-[1100px] flex items-center justify-between gap-4 rounded-full border border-line bg-white/90 px-5 py-2.5 shadow-sm backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-xl text-rose">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blush text-rose font-bold text-lg">
            M
          </span>
          <span>{SITE.name}</span>
        </Link>

        <div className="hidden xl:flex items-center gap-5 text-sm font-semibold text-ink">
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

        <div className="flex items-center gap-3">
          <a
            href={SITE.phoneHref}
            className="hidden sm:inline-block whitespace-nowrap text-sm font-bold text-rose px-2 hover:underline"
          >
            {SITE.phoneDisplay}
          </a>
          {/* Phones get this button in the MobileActionBar instead */}
          <Link
            href="/contact"
            className={cn(buttonVariants({ size: "sm" }), "hidden md:inline-flex")}
          >
            Book Your Consultation
          </Link>
          <MobileMenu links={NAV_LINKS} />
        </div>
      </div>
    </nav>
  );
}
