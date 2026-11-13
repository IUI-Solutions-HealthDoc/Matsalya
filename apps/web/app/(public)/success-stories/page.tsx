import Link from "next/link";
import { Heart } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section, SectionHeader } from "@/components/ui/section";
import { StoryCard } from "@/components/stories/story-card";
import type { StoryListItem } from "@/components/stories/types";
import { serverFetch } from "@/lib/api";

export const metadata = {
  title: "Patient Success Stories | Matsalya IVF Hospital",
  description:
    "Real journeys to parenthood, shared with consent by families treated at Matsalya IVF Hospital.",
};

async function getStories(): Promise<StoryListItem[]> {
  try {
    const data = await serverFetch<StoryListItem[]>("/stories", ["stories"]);
    return Array.isArray(data) ? data : [];
  } catch {
    return []; // backend unavailable: show the empty state instead of an error page
  }
}

export default async function SuccessStoriesPage() {
  const stories = await getStories();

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
      </Section>

      <Section tone="sky">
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
