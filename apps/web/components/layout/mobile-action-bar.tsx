import Link from "next/link";
import { SITE } from "@/lib/site";

/**
 * Bottom bar on small screens with Call + Book Consultation.
 * TODO: fire POST /api/v1/events/click on the Call link once the events API exists.
 */
export function MobileActionBar() {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 flex h-14 border-t border-line bg-white shadow-lg md:hidden">
            <a
        href={SITE.phoneHref}
        className="flex flex-1 items-center justify-center gap-2 font-bold text-sm text-rose border-r border-line hover:bg-blush transition-colors"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
        Call {SITE.phoneDisplay}
      </a>
      <Link
        href="/contact"
        className="flex flex-1 items-center justify-center font-bold text-sm bg-rose text-white hover:bg-rose-hover transition-colors"
      >
        Book Your Consultation
      </Link>
    </div>
  );
}
