import Link from "next/link";
import { ArrowRight, Clock, MapPin, Phone, ShieldCheck, type LucideIcon } from "lucide-react";
import type { SiteSettingsData } from "@/components/settings/types";

// `short` values (registration number, phone) stay on one line; their columns fit the text
type Fact = { icon: LucideIcon; label: string; value: string | null; href?: string; short?: boolean };

/** The key-facts bar that overlaps the bottom of the About header. Values come from site settings. */
export function AboutGlance({ settings }: { settings: SiteSettingsData }) {
  const facts: Fact[] = [
    { icon: ShieldCheck, label: "ART Registration", value: settings.art_registration_no, short: true },
    { icon: Clock, label: "OPD timings", value: settings.opd_timings },
    { icon: Phone, label: "Call us", value: settings.phone, href: `tel:${settings.phone.replace(/\s/g, "")}`, short: true },
    { icon: MapPin, label: "Visit us", value: settings.address },
  ].filter((fact) => fact.value?.trim());

  return (
    <div className="container relative z-10 mx-auto -mt-9 max-w-[1120px] px-6">
      <dl className="grid grid-cols-1 gap-5 rounded-[28px] border border-line bg-white p-5 shadow-[0_20px_50px_rgba(90,33,64,0.10)] sm:p-7 md:grid-cols-2 lg:grid-cols-[auto_1.45fr_auto_1.35fr] lg:gap-0">
        {facts.map(({ icon: Icon, label, value, href, short }) => (
          <div
            key={label}
            className="flex min-w-0 gap-3.5 lg:border-r lg:border-line lg:px-6 lg:first:pl-0 lg:last:border-r-0 lg:last:pr-0"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blush text-rose" aria-hidden="true">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-[13px] text-mutedInk">{label}</dt>
              <dd
                className={`mt-0.5 text-[15px] font-semibold leading-snug text-ink ${short ? "whitespace-nowrap" : "whitespace-pre-line break-words"}`}
              >
                {href ? (
                  <a href={href} className="hover:text-rose">
                    {value}
                  </a>
                ) : (
                  value
                )}
              </dd>
            </div>
          </div>
        ))}
      </dl>
      <div className="mt-3.5 flex justify-end pr-1.5">
        <Link
          href="/facility"
          className="group inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-rose transition-[gap] hover:gap-2.5"
        >
          Take a tour of our facility
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
