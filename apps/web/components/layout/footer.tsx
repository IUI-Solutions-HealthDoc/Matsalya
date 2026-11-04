import Link from "next/link";
import { SITE } from "@/lib/site";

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

export function Footer() {
  return (
    <footer className="bg-wine text-wine-text pt-14 pb-8 mt-16">
      <div className="mx-auto max-w-[1120px] px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-10">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-rose font-bold text-xl">
                M
              </span>
              <span className="font-bold text-2xl text-white">{SITE.name}</span>
            </div>
            <p className="text-sm leading-relaxed text-wine-muted">
              {SITE.address}
              <br />
              OPD: {SITE.opdTimings}
              <br />
              {SITE.email} • {SITE.phoneDisplay}
              <br />
              <span className="inline-block mt-2 font-mono text-xs text-white/90">
                ART Registration No: {SITE.artRegistrationNo}
              </span>
            </p>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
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
            © {new Date().getFullYear()} {SITE.name} IVF Hospital. Treatment outcomes vary from
            person to person. Information on this site is for educational awareness and does not
            replace medical consultation.
          </p>
        </div>
      </div>
    </footer>
  );
}
