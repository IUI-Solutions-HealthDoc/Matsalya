import { notFound } from "next/navigation";
import { PreviewBanner } from "@/components/common/preview-banner";
import { StoryArticle } from "@/components/stories/story-article";
import type { StoryDetail } from "@/components/stories/types";
import { adminRequest, PREVIEW_METADATA, previewLabel } from "@/lib/admin-preview";
import { client } from "@/lib/api";
import { getTreatments } from "@/lib/treatments";

// Admins only: never cached, never shown in search engines
export const dynamic = "force-dynamic";
export const metadata = PREVIEW_METADATA;

interface PreviewPageProps {
  params: Promise<{ id: string }>;
}

/** The story as it will look once published: saved edits included. 404 unless an admin is logged in. */
export default async function StoryPreviewPage({ params }: PreviewPageProps) {
  const request = await adminRequest();
  if (!request) notFound();

  const { data } = await client.GET("/api/v1/stories/admin/{story_id}", {
    params: { path: { story_id: (await params).id } },
    ...request, // the API checks this is an admin
  });
  if (!data) notFound();
  const story = data.data;

  // Link the treatment the same way the live page does: only if its page is published
  const treatments = story.treatment_id ? await getTreatments().catch(() => []) : [];
  const treatment = treatments.find((t) => t.id === story.treatment_id);
  const media = story.featured_media;

  const detail: StoryDetail = {
    id: story.id,
    slug: story.slug,
    title: story.title,
    patient_names: story.patient_names,
    featured_media: media
      ? { url: media.url, alt_text: media.alt_text, width: media.width, height: media.height }
      : null,
    is_featured: story.is_featured,
    published_at: story.published_at,
    content: story.content,
    video_url: story.video_url,
    treatment: treatment ? { slug: treatment.slug, title: treatment.title } : null,
    updated_at: story.updated_at,
  };

  return (
    <>
      <PreviewBanner>{previewLabel(story)}</PreviewBanner>
      <StoryArticle story={detail} />
    </>
  );
}
