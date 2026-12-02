import type { MetadataRoute } from "next";
import type { BlogPostItem } from "@/components/blog/types";
import { serverFetch } from "@/lib/api";
import { SITE_URL } from "@/lib/json-ld";
import { getStoryPage } from "@/lib/stories";
import { getTreatments } from "@/lib/treatments";

/** Final addresses only: a page that redirects (e.g. /book-appointment → /contact) isn't listed. */
const PAGES = [
  "",
  "/treatments",
  "/second-opinion",
  "/success-stories",
  "/facility",
  "/about",
  "/faqs",
  "/blog",
  "/contact",
  "/privacy-policy",
  "/terms",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Published content; if the API is down, the sitemap still lists the pages above
  const [treatments, stories, posts] = await Promise.all([
    getTreatments().catch(() => []),
    getStoryPage(1, { pageSize: 50 }).then((p) => p.stories).catch(() => []), // the API's most per page
    serverFetch<BlogPostItem[]>("/blog?page_size=100", ["blog"]).catch(() => []),
  ]);
  const item = (path: string, lastModified: string | Date, priority: number) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency: "monthly" as const,
    priority,
  });

  return [
    ...PAGES.map((path) => ({ ...item(path, new Date(), path === "" ? 1.0 : 0.8), changeFrequency: "weekly" as const })),
    ...treatments.map((t) => item(`/treatments/${t.slug}`, t.updated_at, 0.7)),
    ...stories.map((s) => item(`/success-stories/${s.slug}`, s.published_at ?? new Date(), 0.6)),
    ...posts.map((p) => item(`/blog/${p.slug}`, p.updated_at, 0.6)),
  ];
}
