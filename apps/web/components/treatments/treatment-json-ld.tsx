import type { FaqItem, TreatmentDetail } from "@/lib/treatments";

// Google needs absolute URLs. Same production default as app/sitemap.ts.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.matsalya.com";

interface TreatmentJsonLdProps {
  treatment: TreatmentDetail;
  faqs: FaqItem[];
}

/** schema.org data for search engines: MedicalProcedure, BreadcrumbList and FAQPage. */
export function TreatmentJsonLd({ treatment, faqs }: TreatmentJsonLdProps) {
  const url = `${SITE_URL}/treatments/${treatment.slug}`;
  const crumbs = [
    ["Home", SITE_URL],
    ["Treatments", `${SITE_URL}/treatments`],
    [treatment.title, url],
  ];

  const graph = [
    {
      "@type": "MedicalProcedure",
      name: treatment.title,
      description: treatment.short_description ?? undefined,
      url,
      image: treatment.featured_media?.url,
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(([name, item], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item,
      })),
    },
    ...(faqs.length
      ? [
          {
            "@type": "FAQPage",
            mainEntity: faqs.map((faq) => ({
              "@type": "Question",
              name: faq.question,
              acceptedAnswer: { "@type": "Answer", text: faq.answer },
            })),
          },
        ]
      : []),
  ];

  // Escape "<" so admin-entered text can never close the <script> tag early
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }}
    />
  );
}
