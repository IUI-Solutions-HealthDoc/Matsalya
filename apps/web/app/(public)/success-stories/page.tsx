import { notFound } from "next/navigation";
import { Heart } from "lucide-react";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Section, SectionHeader } from "@/components/ui/section";
import { StoriesConsentNote } from "@/components/stories/stories-consent-note";
import { StoryCard } from "@/components/stories/story-card";
import { StoryFilters } from "@/components/stories/story-filters";
import { getStoryPage, type StoryPage } from "@/lib/stories";

export const metadata = {
  title: "Patient Success Stories | Matsalya IVF Hospital",
  description:
    "Real journeys to parenthood, shared with consent by families treated at Matsalya IVF Hospital.",
};

async function getStories(page: number, treatment?: string): Promise<StoryPage> {
  try {
    return await getStoryPage(page, { treatment });
  } catch {
    // backend unavailable: show the empty state instead of an error page
    return { stories: [], page, totalPages: 1, treatments: [] };
  }
}

export default async function SuccessStoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; treatment?: string }>;
}) {
  const { page: pageParam, treatment: treatmentParam } = await searchParams;
  const page = pageParam === undefined ? 1 : Number(pageParam);
  if (!Number.isInteger(page) || page < 1) notFound();
  const treatment = typeof treatmentParam === "string" ? treatmentParam.toLowerCase() : undefined;

  const { stories, totalPages, treatments } = await getStories(page, treatment);
  if (page > totalPages) notFound(); // e.g. ?page=99
  // An unknown or no-longer-live treatment, e.g. ?treatment=old-name (skipped if the API is down)
  if (treatment && treatments.length > 0 && !treatments.some((t) => t.slug === treatment)) notFound();

  const basePath = treatment
    ? `/success-stories?treatment=${encodeURIComponent(treatment)}`
    : "/success-stories";

  return (
    <>
      <Section tone="blush-fade" spacing="lg">
        <SectionHeader
          as="h1"
          align="center"
          title="Journeys to parenthood"
          description="Every story here is shared with the family's written consent, in their own words."
          className="mb-8"
        />
        <StoryFilters treatments={treatments} active={treatment} />

        <div className="mt-12">
          {stories.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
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
        </div>

        <Pagination page={page} totalPages={totalPages} basePath={basePath} className="mt-10" />
        {stories.length > 0 && <StoriesConsentNote />}
      </Section>

      <ConsultationCta
        title="Start your own journey"
        description="Our team will call you to talk through your options, in confidence."
      />
    </>
  );
}
