/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { StoryVideo } from "@/components/stories/story-video";
import type { StoryDetail } from "@/components/stories/types";
import { serverFetch } from "@/lib/api";

interface StoryPageProps {
  params: Promise<{ slug: string }>;
}

async function getStory(slug: string): Promise<StoryDetail> {
  return serverFetch<StoryDetail>(`/stories/${slug}`, ["stories"]);
}

export async function generateMetadata({ params }: StoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const story = await getStory(slug);
    return {
      title: `${story.title} | Matsalya IVF Hospital`,
      description: `${story.patient_names || "A family"} share their journey to parenthood.`,
    };
  } catch {
    return { title: "Story Not Found | Matsalya IVF Hospital" };
  }
}

export default async function StoryPage({ params }: StoryPageProps) {
  const { slug } = await params;
  let story: StoryDetail;
  try {
    story = await getStory(slug);
  } catch {
    notFound();
  }

  return (
    <article className="py-12 md:py-20 bg-gradient-to-b from-blush/40 via-white to-sky/20 min-h-screen">
      <div className="container mx-auto max-w-[840px] px-6">
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-1.5 text-xs text-mutedInk">
          <Link href="/" className="hover:text-rose transition-colors">Home</Link>
          <ChevronRight className="h-3 w-3 text-mutedInk/50" />
          <Link href="/success-stories" className="hover:text-rose transition-colors">
            Success Stories
          </Link>
          <ChevronRight className="h-3 w-3 text-mutedInk/50" />
          <span className="text-ink font-medium truncate min-w-0">{story.title}</span>
        </nav>

        <header className="mb-8 border-b border-line pb-6">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-ink leading-tight">
            {story.title}
          </h1>
          {story.patient_names && (
            <p className="mt-3 text-sm font-medium text-mutedInk">{story.patient_names}</p>
          )}
        </header>

        {story.featured_media?.url && (
          <div className="mb-10 overflow-hidden rounded-3xl border border-line shadow-sm aspect-[16/9] bg-blush">
            <img
              src={story.featured_media.url}
              alt={story.featured_media.alt_text || story.title}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <RichTextRenderer content={story.content} />

        {story.video_url && (
          <div className="mt-10">
            <StoryVideo videoUrl={story.video_url} title={story.title} />
          </div>
        )}

        {story.treatment && (
          <Link
            href={`/treatments/${story.treatment.slug}`}
            className="mt-10 flex items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 hover:border-rose/40 transition-colors"
          >
            <span className="text-sm text-mutedInk">
              Their treatment: <strong className="text-ink">{story.treatment.title}</strong>
            </span>
            <span className="flex items-center gap-1 text-xs font-bold text-rose shrink-0">
              Learn more <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        )}

        <div className="mt-10 rounded-2xl bg-sky p-5 border border-sky-2 flex items-start gap-3.5 text-xs text-mutedInk">
          <ShieldCheck className="h-5 w-5 text-sky-ink shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Shared with the family&apos;s written consent. Every journey is different, and results
            depend on each patient&apos;s medical history.
          </p>
        </div>

        <div className="mt-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <Link href="/success-stories" className={buttonVariants({ variant: "link" })}>
            ← More stories
          </Link>
          <Link href="/contact" className={buttonVariants()}>
            Book Your Consultation
          </Link>
        </div>
      </div>
    </article>
  );
}
