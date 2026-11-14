import { JsonLd } from "@/components/common/json-ld";
import type { FaqItem } from "@/lib/faqs";
import { breadcrumbList, faqPage, SITE_URL, type Crumb } from "@/lib/json-ld";
import type { TreatmentDetail } from "@/lib/treatments";

/** The breadcrumb trail for a treatment page, shared by the hero and the JSON-LD. */
export function treatmentCrumbs(treatment: TreatmentDetail): Crumb[] {
  return [
    ["Treatments", "/treatments"],
    [treatment.title, `/treatments/${treatment.slug}`],
  ];
}

interface TreatmentJsonLdProps {
  treatment: TreatmentDetail;
  faqs: FaqItem[];
}

/** schema.org data for search engines: MedicalProcedure, BreadcrumbList and FAQPage. */
export function TreatmentJsonLd({ treatment, faqs }: TreatmentJsonLdProps) {
  const graph: object[] = [
    {
      "@type": "MedicalProcedure",
      name: treatment.title,
      description: treatment.short_description ?? undefined,
      url: `${SITE_URL}/treatments/${treatment.slug}`,
      image: treatment.featured_media?.url,
    },
    breadcrumbList(treatmentCrumbs(treatment)),
  ];
  const faqLd = faqPage(faqs);
  if (faqLd) graph.push(faqLd);
  return <JsonLd graph={graph} />;
}
