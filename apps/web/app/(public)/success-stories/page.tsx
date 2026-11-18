import Link from "next/link";
import { notFound } from "next/navigation";
import { Heart } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Section, SectionHeader } from "@/components/ui/section";
import { StoryCard } from "@/components/stories/story-card";
import { getStoryPage, type StoryPage } from "@/lib/stories";

export const metadata = {
  title: "Patient Success Stories | Matsalya IVF Hospital",
  description:
    "Real journeys to parenthood, shared with consent by families treated at Matsalya IVF Hospital.",
};

async function getStories(page: number): Promise<StoryPage> {
  try {
    return await getStoryPage(page);
  } catch {
    // backend unavailable: show the empty state instead of an error page
    return { stories: [], page, totalPages: 1 };
  }
}

export default async function SuccessStoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = pageParam === undefined ? 1 : Number(pageParam);
  if (!Number.isInteger(page) || page < 1) notFound();

  const { stories, totalPages } = await getStories(page);
  if (page > totalPages) notFound(); // e.g. ?page=99

  return (
    <>
      <Section tone="blush-fade" spacing="lg">
        <SectionHeader
          align="center"
          eyebrow="Patient Success Stories"
          title="Journeys to parenthood"
          description="Every story here is shared with the family's written consent, in their own words."
        />

        {stories.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {stories.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>
        ) : (
          <EmptyState
            className="mx-auto max-w-lg bg-white"
            icon={<Heart className="h-6 w-6 text-rose" />}
            title="Stories coming soon"
            description="Families are sharing their journeys with us. Please check back shortly."
          />
        )}

        <Pagination page={page} totalPages={totalPages} basePath="/success-stories" className="mt-10" />
      </Section>

      <Section tone="white" className="bg-gradient-to-b from-sky-50/50 via-blush/30 to-rose-50/40 border-0 pb-16 sm:pb-20">
        <SectionHeader
          align="center"
          title="Start your own journey"
          description="Our team will call you to talk through your options, in confidence."
        />
        <div className="flex justify-center">
          <Link href="/contact" className={buttonVariants()}>
            Book Your Consultation
          </Link>
        </div>
      </Section>
    </>
  );
}
