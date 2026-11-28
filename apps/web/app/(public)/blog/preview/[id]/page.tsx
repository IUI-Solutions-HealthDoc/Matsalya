import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/blog/blog-article";
import type { BlogPostItem } from "@/components/blog/types";
import { PreviewBanner } from "@/components/common/preview-banner";
import { adminRequest, PREVIEW_METADATA, previewLabel } from "@/lib/admin-preview";
import { client } from "@/lib/api";

// Admins only: never cached, never shown in search engines
export const dynamic = "force-dynamic";
export const metadata = PREVIEW_METADATA;

interface PreviewPageProps {
  params: Promise<{ id: string }>;
}

/** The article as it will look once published: saved edits included. 404 unless staff are logged in. */
export default async function BlogPreviewPage({ params }: PreviewPageProps) {
  const request = await adminRequest();
  if (!request) notFound();

  const { data } = await client.GET("/api/v1/blog/admin/{post_id}", {
    params: { path: { post_id: (await params).id } },
    ...request, // the API checks this person may edit content
  });
  if (!data) notFound();
  const post = data.data;

  return (
    <>
      <PreviewBanner>{previewLabel(post)}</PreviewBanner>
      <BlogArticle post={post as BlogPostItem} />
    </>
  );
}
