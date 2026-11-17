import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { TreatmentArticle } from "@/components/treatments/treatment-article";
import { client } from "@/lib/api";
import { getTreatmentFaqs } from "@/lib/treatments";

// Admins only: never cached, never shown in search engines
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

interface PreviewPageProps {
  params: Promise<{ id: string }>;
}

/** The treatment as it will look once published: saved edits included. 404 unless an admin is logged in. */
export default async function TreatmentPreviewPage({ params }: PreviewPageProps) {
  const token = (await cookies()).get("access_token")?.value;
  if (!token) notFound();

  const { data } = await client.GET("/api/v1/treatments/admin/{treatment_id}", {
    params: { path: { treatment_id: (await params).id } },
    headers: { Authorization: `Bearer ${token}` }, // the API checks this is an admin
    cache: "no-store",
  });
  if (!data) notFound();
  const treatment = data.data;
  const faqs = await getTreatmentFaqs(treatment.slug).catch(() => []);

  return (
    <>
      <p role="status" className="bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-900">
        Preview: {treatment.status === "published" && !treatment.has_pending_changes ? "this is the live version." : "not published yet."}
      </p>
      <TreatmentArticle treatment={treatment} faqs={faqs} />
    </>
  );
}
