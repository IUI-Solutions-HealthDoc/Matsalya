/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { SITE } from "@/lib/site";
import type { SiteSettingsData } from "@/components/settings/types";

const FOOTER_COLUMNS = [
  {
    title: "Treatments",
    links: [
      { href: "/treatments", label: "IVF & ICSI" },
      { href: "/treatments", label: "IUI Treatment" },
      { href: "/treatments", label: "Fertility Evaluation" },
      { href: "/second-opinion", label: "Second Opinion" },
    ],
  },
  {
    title: "About Matsalya",
    links: [
      { href: "/about", label: "About Us" },
      { href: "/facility", label: "Our Facility" },
      { href: "/success-stories", label: "Patient Stories" },
      { href: "/blog", label: "Fertility Education Blog" },
      { href: "/contact", label: "Clinic Contact & Hours" },
    ],
  },
  {
    title: "Support & Legal",
    links: [
      { href: "/faqs", label: "Frequently Asked Questions" },
      { href: "/privacy-policy", label: "Privacy & Data Policy" },
      { href: "/terms", label: "Terms of Service" },
    ],
  },
];

interface FooterProps {
  settings?: SiteSettingsData | null;
}

export function Footer({ settings }: FooterProps) {
  const hospitalName = settings?.hospital_name || SITE.name;
  const address = settings?.address || SITE.address;
  const opdTimings = settings?.opd_timings || SITE.opdTimings;
  const email = settings?.email || SITE.email;
  const phone = settings?.phone || SITE.phoneDisplay;
  const artRegNo = settings?.art_registration_no || SITE.artRegistrationNo;
  const logoUrl = settings?.logo_media?.url;
  const accreditations = settings?.accreditations || [];

  return (
    <footer className="bg-wine text-wine-text pt-14 pb-8 mt-16 overflow-hidden">
      <div className="mx-auto max-w-[1120px] px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-10">
          <div className="space-y-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={hospitalName}
                  className="h-10 w-auto max-w-[160px] object-contain rounded-md bg-white p-1 shrink-0"
                />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-rose font-bold text-xl shrink-0">
                  {hospitalName.charAt(0) || "M"}
                </span>
              )}
              <span className="font-bold text-xl text-white truncate min-w-0">{hospitalName}</span>
            </div>
            <div className="text-sm leading-relaxed text-wine-muted space-y-1 break-words">
              <p>{address}</p>
              <p className="whitespace-pre-line text-xs text-wine-muted/90">
                <span className="font-semibold text-white/90">OPD: </span>
                {opdTimings}
              </p>
              <p className="text-xs break-all">
                <a href={`mailto:${email}`} className="hover:text-white transition-colors underline">
                  {email}
                </a>
                {" • "}
                <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="hover:text-white transition-colors underline whitespace-nowrap">
                  {phone}
                </a>
              </p>
              <p className="pt-1">
                <span className="inline-block font-mono text-xs text-white/90 font-medium">
                  ART Registration No: {artRegNo}
                </span>
              </p>
            </div>

            {/* Accreditations Badges */}
            {accreditations.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {accreditations.map((acc, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-white/10 text-white/90 border border-white/15 break-words"
                  >
                    {acc.name}: {acc.number}
                  </span>
                ))}
              </div>
            )}
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title} className="min-w-0">
              <h4 className="font-bold text-sm text-white mb-3">{column.title}</h4>
              <ul className="space-y-2 text-sm text-wine-muted">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="hover:text-white transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-wine-line pt-6 text-xs text-wine-muted">
          <p>
            © {new Date().getFullYear()} {hospitalName}. Treatment outcomes vary from
            person to person. Information on this site is for educational awareness and does not
            replace medical consultation.
          </p>
        </div>
      </div>
    </footer>
  );
}
