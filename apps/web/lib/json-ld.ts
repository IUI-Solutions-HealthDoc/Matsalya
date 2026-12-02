import type { SiteSettingsData } from "@/components/settings/types";
import type { FaqItem } from "@/lib/faqs";

// Google needs absolute URLs. Same production default as app/sitemap.ts.
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.matsalya.com";

/** One step in a breadcrumb trail after Home: [name, path], e.g. ["Treatments", "/treatments"]. */
export type Crumb = [name: string, path: string];

export function breadcrumbList(crumbs: Crumb[]) {
  const trail: Crumb[] = [["Home", ""], ...crumbs];
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: `${SITE_URL}${path}`,
    })),
  };
}

/** The hospital itself, from Site Settings (ARCHITECTURE §3). Shown on the home page. */
export function medicalOrganization(settings: SiteSettingsData) {
  const profiles = Object.values(settings.social_links ?? {}).filter((url): url is string => !!url);
  return {
    "@type": "MedicalOrganization",
    "@id": `${SITE_URL}/#organization`,
    name: settings.hospital_name,
    url: SITE_URL,
    logo: settings.logo_media?.url ?? `${SITE_URL}/logo.png`,
    image: `${SITE_URL}/og-image.png`,
    telephone: settings.phone,
    email: settings.email,
    address: { "@type": "PostalAddress", streetAddress: settings.address, addressCountry: "IN" },
    ...(profiles.length > 0 && { sameAs: profiles }),
  };
}

/** Only FAQs whose JSON-LD belongs on this page (the API picks one page per FAQ); null if none. */
export function faqPage(faqs: FaqItem[]) {
  const own = faqs.filter((faq) => faq.in_schema !== false); // missing = cached before in_schema existed
  if (own.length === 0) return null;
  return {
    "@type": "FAQPage",
    mainEntity: own.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}
