import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AboutContent } from "@/components/pages/about-content";
import { loadOrDefer } from "@/lib/cache";
import { getPage } from "@/lib/pages";
import { getReviews } from "@/lib/reviews";
import { getSiteSettings } from "@/lib/site";

const SLUG = "about";

export async function generateMetadata(): Promise<Metadata> {
  // If the API is down, skip the title quietly: the page itself then shows error.tsx
  const page = await getPage(SLUG).catch(() => null);
  if (!page) return {};
  return {
    title: page.meta_title ? { absolute: page.meta_title } : page.title,
    description: page.meta_description ?? undefined,
  };
}

export default async function AboutPage() {
  const [page, settings, reviews, facility] = await Promise.all([
    loadOrDefer(getPage(SLUG)),
    getSiteSettings(), // falls back to built-in defaults if the API is down
    getReviews("about"), // none if the API is down
    getPage("facility").catch(() => null), // its photos for the "See our facility" strip
  ]);
  if (!page) notFound(); // not published yet

  return (
    <AboutContent page={page} settings={settings} reviews={reviews} facilityPhotos={facility?.gallery ?? []} />
  );
}
