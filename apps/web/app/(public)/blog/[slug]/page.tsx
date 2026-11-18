/* eslint-disable @next/next/no-img-element */
import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BlogCategoryBadge } from "@/components/blog/blog-category-badge";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { serverFetch } from "@/lib/api";
import type { BlogPostItem } from "@/components/blog/types";
import { ChevronRight, Calendar, User, Clock, ShieldCheck, ArrowRight } from "lucide-react";
import type { Metadata } from "next";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const post = await serverFetch<BlogPostItem>(`/blog/${slug}`, [`blog:${slug}`], 3600);
    return {
      title: post.meta_title || `${post.title} | Matsalya IVF Hospital`,
      description: post.meta_description || post.excerpt || "Fertility guide from Matsalya IVF Hospital.",
    };
  } catch {
    return {
      title: "Article Not Found | Matsalya IVF Hospital",
    };
  }
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  let post: BlogPostItem;

  try {
    post = await serverFetch<BlogPostItem>(`/blog/${slug}`, [`blog:${slug}`], 3600);
  } catch {
    notFound();
  }

  if (post.slug && post.slug !== slug) {
    redirect(`/blog/${post.slug}`);
  }

  // Calculate reading time
  const wordCount = (post.excerpt || "").split(/\s+/).length + 400;
  const readingTime = Math.max(2, Math.ceil(wordCount / 200));

  return (
    <article className="pt-24 pb-12 md:pt-32 md:pb-20 bg-gradient-to-b from-blush/40 via-white to-sky/20 min-h-screen">
      <div className="container mx-auto max-w-[840px] px-6">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-1.5 text-xs text-mutedInk">
          <Link href="/" className="hover:text-rose transition-colors">Home</Link>
          <ChevronRight className="h-3 w-3 text-mutedInk/50" />
          <Link href="/blog" className="hover:text-rose transition-colors">Blog</Link>
          <ChevronRight className="h-3 w-3 text-mutedInk/50" />
          <span className="text-ink font-medium truncate max-w-[240px] sm:max-w-md">{post.title}</span>
        </nav>

        {/* Article Header */}
        <header className="space-y-4 mb-8">
          <BlogCategoryBadge category={post.category} />
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-ink leading-tight">
            {post.title}
          </h1>

          {/* Meta details */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-mutedInk pt-2 border-b border-line pb-6">
            <span className="flex items-center gap-1.5 font-medium text-ink">
              <User className="h-3.5 w-3.5 text-rose" />
              {post.display_author}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-mutedInk/70" />
              {new Date(post.published_at || post.created_at).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-mutedInk/70" />
              {readingTime} min read
            </span>
          </div>
        </header>

        {/* Featured Cover Banner */}
        {post.cover_media?.url && (
          <div className="mb-10 overflow-hidden rounded-3xl border border-line shadow-sm aspect-[16/9] bg-blush">
            <img
              src={post.cover_media.url}
              alt={post.cover_media.alt_text || post.title}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        {/* Lead Excerpt */}
        {post.excerpt && (
          <div className="mb-8 rounded-2xl bg-blush/60 border border-blush-2 p-6 text-base font-medium leading-relaxed text-ink italic">
            &ldquo;{post.excerpt}&rdquo;
          </div>
        )}

        {/* Rich Text Body Content */}
        <div className="rich-text-content">
          <RichTextRenderer content={post.content} />
        </div>

        {/* Medical Integrity Notice */}
        <div className="mt-12 rounded-2xl bg-sky p-5 border border-sky-2 flex items-start gap-3.5 text-xs text-mutedInk">
          <ShieldCheck className="h-5 w-5 text-sky-ink shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-ink">Medical Information Notice:</strong> This article is authored for patient education and informational transparency regarding reproductive health and Assisted Reproductive Technology (ART). Clinical protocols differ based on individual medical histories and diagnostic assessments.
          </p>
        </div>

        {/* Consultation CTA Banner */}
        <div className="mt-12 rounded-3xl bg-wine p-8 sm:p-10 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-md">
            <span className="text-xs uppercase tracking-widest text-wine-muted font-bold block">
              Personalized Guidance
            </span>
            <h3 className="text-xl sm:text-2xl font-bold leading-snug">
              Have questions about your fertility journey?
            </h3>
            <p className="text-xs sm:text-sm text-wine-text leading-relaxed">
              Book a confidential consultation with our embryology and medical team in Noida.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-bold text-wine hover:bg-blush transition-colors shrink-0 shadow-sm"
          >
            Book Your Consultation
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
