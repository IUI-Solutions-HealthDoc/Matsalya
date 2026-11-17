import type { MetadataRoute } from "next";
import { getTreatments } from "@/lib/treatments";

const baseUrl = "https://www.matsalya.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    "",
    "/treatments",
    "/second-opinion",
    "/success-stories",
    "/success-rates",
    "/facility",
    "/about",
    "/faqs",
    "/blog",
    "/book-appointment",
    "/privacy-policy",
    "/terms",
  ];

  // Published treatments; if the API is down, the sitemap still lists the pages above
  const treatments = await getTreatments().catch(() => []);

  return [
    ...staticRoutes.map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1.0 : 0.8,
    })),
    ...treatments.map((t) => ({
      url: `${baseUrl}/treatments/${t.slug}`,
      lastModified: t.updated_at,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
