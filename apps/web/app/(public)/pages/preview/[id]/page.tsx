import { notFound } from "next/navigation";
import { PreviewBanner } from "@/components/common/preview-banner";
import { AboutContent } from "@/components/pages/about-content";
import { FacilityContent } from "@/components/pages/facility-content";
import { LegalArticle } from "@/components/pages/legal-page";
import { SecondOpinionContent } from "@/components/pages/second-opinion-content";
import { adminRequest, PREVIEW_METADATA, previewLabel } from "@/lib/admin-preview";
import { client } from "@/lib/api";
import { getPage, type PageData } from "@/lib/pages";
import { getReviews } from "@/lib/reviews";
import { getSiteSettings } from "@/lib/site";

// Admins only: never cached, never shown in search engines
export const dynamic = "force-dynamic";
export const metadata = PREVIEW_METADATA;

interface PreviewPageProps {
  params: Promise<{ id: string }>;
}

/** A static page as it will look once published: saved text and gallery edits included. */
export default async function PagePreviewPage({ params }: PreviewPageProps) {
  const request = await adminRequest();
  if (!request) notFound();

  const { data } = await client.GET("/api/v1/pages/admin/{page_id}", {
    params: { path: { page_id: (await params).id } },
    ...request, // the API checks this is an admin
  });
  if (!data) notFound();
  const admin = data.data;

  const page: PageData = {
    slug: admin.slug,
    title: admin.title,
    body: admin.body,
    sections: admin.sections ?? null, // draft steps included
    version: admin.version,
    is_legal: admin.is_legal,
    meta_title: admin.meta_title,
    meta_description: admin.meta_description,
    published_at: admin.published_at,
    updated_at: admin.updated_at,
    gallery: (admin.gallery ?? []).map(({ media, caption }) => ({
      url: media.url,
      alt_text: media.alt_text,
      width: media.width,
      height: media.height,
      caption,
    })),
  };

  return (
    <>
      <PreviewBanner>{previewLabel(admin)}</PreviewBanner>
      <PageContent page={page} />
    </>
  );
}

/** The same content component the live page at /{slug} uses. */
async function PageContent({ page }: { page: PageData }) {
  if (page.is_legal) return <LegalArticle page={page} />;
  switch (page.slug) {
    case "about":
      return (
        <AboutContent
          page={page}
          settings={await getSiteSettings()}
          reviews={await getReviews("about")}
          facilityPhotos={(await getPage("facility").catch(() => null))?.gallery ?? []}
        />
      );
    case "facility":
      return <FacilityContent page={page} />;
    case "second-opinion":
      return <SecondOpinionContent page={page} />;
    default:
      notFound();
  }
}
