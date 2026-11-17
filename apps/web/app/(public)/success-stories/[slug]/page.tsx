import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { StoryArticle } from "@/components/stories/story-article";
import { getStory } from "@/lib/stories";

interface StoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: StoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const found = await getStory(slug).catch(() => null);
  if (!found || !("story" in found)) return { title: "Story Not Found | Matsalya IVF Hospital" };
  const { story } = found;
  return {
    title: `${story.title} | Matsalya IVF Hospital`,
    description: `${story.patient_names || "A family"} share their journey to parenthood.`,
  };
}

export default async function StoryPage({ params }: StoryPageProps) {
  const { slug } = await params;
  const found = await getStory(slug).catch(() => null);
  // A deleted story sends its visitors to the stories list (spec §9.5), with a 307
  if (found && "removed" in found) redirect("/success-stories");
  if (!found) notFound();
  const { story } = found;
  // A renamed story's old address: show it at its new one
  if (story.slug !== slug) redirect(`/success-stories/${story.slug}`);

  return <StoryArticle story={story} />;
}
