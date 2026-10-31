import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://www.matsalya.com";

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

  return staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1.0 : 0.8,
  }));
}

