import React from "react";
import { BlogHubView } from "@/components/blog/blog-hub-view";
import { serverFetch } from "@/lib/api";
import type { BlogPostItem } from "@/components/blog/types";

export const metadata = {
  title: "Fertility Knowledge & IVF Guides | Matsalya IVF Hospital",
  description:
    "Evidence-based fertility knowledge, IVF science, preparation guides, and clinical insights from Matsalya IVF Hospital in Noida.",
};

export const revalidate = 60; // ISR cache revalidation

export default async function BlogPage() {
  let posts: BlogPostItem[] = [];

  try {
    const data = await serverFetch<BlogPostItem[]>(
      "/blog?status=published&page_size=50",
      ["blog"]
    );
    posts = Array.isArray(data) ? data : [];
  } catch {
    // If backend is unavailable or starting up, fall back gracefully
    posts = [];
  }

  return (
    <div className="pt-24 pb-16 md:pt-32 md:pb-24 bg-gradient-to-b from-blush/60 via-white to-sky/30 min-h-screen">
      <div className="container mx-auto max-w-[1120px] px-6">
        {/* Page Hero Header */}
        <div className="max-w-2xl mx-auto text-center mb-12">
          <span className="eyebrow block mb-2">Fertility Knowledge Hub</span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-ink tracking-tight mb-4">
            Evidence-Based Care &amp; Guides
          </h1>
          <p className="text-mutedInk text-base leading-relaxed">
            Transparent insights, medical explanations, and clear guidance written by our clinical embryology and fertility coordination team.
          </p>
        </div>

        {/* Client Interactive Hub */}
        <BlogHubView initialPosts={posts} />
      </div>
    </div>
  );
}
