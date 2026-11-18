import Link from "next/link";
import { ArrowRight, Clock, MapPin, Phone, ShieldCheck, type LucideIcon } from "lucide-react";
import type { SiteSettingsData } from "@/components/settings/types";

type Fact = { icon: LucideIcon; label: string; value: string; full: string; href?: string };

/**
 * Key facts as slim pills under the About intro. Values come from site settings; long ones
 * (timings, address) show their first line and the full text on hover.
 */
export function AboutGlance({ settings }: { settings: SiteSettingsData }) {
  const fact = (icon: LucideIcon, label: string, full: string | null, href?: string): Fact | null => {
    const text = full?.trim();
    return text ? { icon, label, value: text.split("\n")[0].trim(), full: text, href } : null;
  };
  const facts = [
    fact(ShieldCheck, "ART Reg.", settings.art_registration_no),
    fact(Phone, "Call", settings.phone, `tel:${settings.phone.replace(/\s/g, "")}`),
    fact(Clock, "OPD", settings.opd_timings),
    fact(MapPin, "Visit", settings.address),
  ].filter((f): f is Fact => f !== null);

  return (
    <div className="mt-8 flex flex-wrap items-center gap-2.5">
      <ul className="contents">
        {facts.map(({ icon: Icon, label, value, full, href }) => {
          const body = (
            <>
              <Icon className="h-4 w-4 shrink-0 text-rose" aria-hidden="true" />
              <span className="text-mutedInk">{label}</span>
              <span className="truncate font-semibold text-ink">{value}</span>
            </>
          );
          const pill =
            "flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-line bg-white/80 px-3.5 py-2 text-sm shadow-xs backdrop-blur sm:max-w-[32rem]";
          return (
            <li key={label} className="min-w-0 max-w-full" title={full}>
              {href ? (
                <a href={href} className={`${pill} transition-colors hover:border-rose`}>
                  {body}
                </a>
              ) : (
                <span className={pill}>{body}</span>
              )}
            </li>
          );
        })}
      </ul>
      <Link
        href="/facility"
        className="inline-flex min-h-[40px] items-center gap-1.5 px-1 text-sm font-semibold text-rose transition-[gap] hover:gap-2.5"
      >
        Take a tour of our facility
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
