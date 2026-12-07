import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { TreatmentArticle } from "@/components/treatments/treatment-article";
import { TreatmentJsonLd } from "@/components/treatments/treatment-json-ld";
import { getTreatment, getTreatmentFaqs, getTreatments } from "@/lib/treatments";

interface TreatmentPageProps {
  params: Promise<{ slug: string }>;
}

/** Builds every published treatment during deploy. Newer ones (or all, if the API is down) build on first visit. */
export async function generateStaticParams() {
  const treatments = await getTreatments().catch(() => []);
  return treatments.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: TreatmentPageProps): Promise<Metadata> {
  // If the API is down, skip the title quietly: the page itself then shows error.tsx
  const treatment = await getTreatment((await params).slug).catch(() => undefined);
  if (treatment === null) return { title: "Treatment Not Found" }; // the page shows 404
  if (!treatment || treatment === "removed") return {}; // API down, or the page redirects

  return {
    // meta_title is a complete title, so skip the " | Matsalya IVF Hospital" template
    title: treatment.meta_title ? { absolute: treatment.meta_title } : treatment.title,
    description: treatment.meta_description ?? treatment.short_description ?? undefined,
  };
}

export default async function TreatmentPage({ params }: TreatmentPageProps) {
  const { slug } = await params;
  // If only the FAQs can't load, the treatment still shows (without them) instead of an error page
  const [treatment, faqs] = await Promise.all([getTreatment(slug), getTreatmentFaqs(slug).catch(() => [])]);
  if (treatment === "removed") redirect("/treatments"); // 307: send visitors to the other treatments
  if (!treatment) notFound();
  // An old address: the API followed its redirect, so send the visitor to the current one (308)
  if (treatment.slug !== slug) permanentRedirect(`/treatments/${treatment.slug}`);

  return (
    <>
      <TreatmentJsonLd treatment={treatment} faqs={faqs} />
      <TreatmentArticle treatment={treatment} faqs={faqs} />
    </>
  );
}
