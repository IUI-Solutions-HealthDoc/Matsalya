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

export function faqPage(faqs: FaqItem[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}
