import { notFound } from "next/navigation";
import { PreviewBanner } from "@/components/common/preview-banner";
import { TreatmentArticle } from "@/components/treatments/treatment-article";
import { adminRequest, PREVIEW_METADATA, previewLabel } from "@/lib/admin-preview";
import { client } from "@/lib/api";
import { getTreatmentFaqs } from "@/lib/treatments";

// Admins only: never cached, never shown in search engines
export const dynamic = "force-dynamic";
export const metadata = PREVIEW_METADATA;

interface PreviewPageProps {
  params: Promise<{ id: string }>;
}

/** The treatment as it will look once published: saved edits included. 404 unless an admin is logged in. */
export default async function TreatmentPreviewPage({ params }: PreviewPageProps) {
  const request = await adminRequest();
  if (!request) notFound();

  const { data } = await client.GET("/api/v1/treatments/admin/{treatment_id}", {
    params: { path: { treatment_id: (await params).id } },
    ...request, // the API checks this person may edit content
  });
  if (!data) notFound();
  const treatment = data.data;
  const faqs = await getTreatmentFaqs(treatment.slug).catch(() => []);

  return (
    <>
      <PreviewBanner>{previewLabel(treatment)}</PreviewBanner>
      <TreatmentArticle treatment={treatment} faqs={faqs} />
    </>
  );
}
