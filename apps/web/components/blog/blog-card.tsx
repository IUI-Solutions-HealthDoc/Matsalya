/* eslint-disable @next/next/no-img-element */
import React from "react";
import Link from "next/link";
import { BlogCategoryBadge } from "./blog-category-badge";
import { Clock, BookOpen } from "lucide-react";
import type { BlogPostItem } from "./types";

interface BlogCardProps {
  post: BlogPostItem;
}

export function BlogCard({ post }: BlogCardProps) {
  // Approximate reading time (200 words / min)
  const wordCount = (post.excerpt || "").split(/\s+/).length + 350;
  const readingTime = Math.max(2, Math.ceil(wordCount / 200));

  return (
    <article className="group flex flex-col rounded-3xl border border-line bg-white shadow-xs hover:shadow-md transition-all duration-300 overflow-hidden hover:-translate-y-1">
      {/* Cover Image */}
      <Link href={`/blog/${post.slug}`} aria-label={post.title} className="block relative aspect-[16/9] w-full overflow-hidden bg-blush">
        {post.cover_media?.url ? (
          <img
            src={post.cover_media.url}
            alt={post.cover_media.alt_text || post.title}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-blush/60">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 shadow-xs">
              <BookOpen className="h-6 w-6 text-rose" />
            </div>
          </div>
        )}
      </Link>

      {/* Card Content */}
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <BlogCategoryBadge category={post.category} />
          <span className="flex items-center gap-1 text-[11px] font-medium text-mutedInk">
            <Clock className="h-3 w-3 text-mutedInk/70" />
            {readingTime} min read
          </span>
        </div>

        <h3 className="text-lg font-bold tracking-tight text-ink group-hover:text-rose transition-colors line-clamp-2 leading-snug">
          <Link href={`/blog/${post.slug}`}>{post.title}</Link>
        </h3>

        {post.excerpt && (
          <p className="mt-2 text-xs text-mutedInk leading-relaxed line-clamp-3">
            {post.excerpt}
          </p>
        )}

        <div className="mt-auto pt-4 flex items-center justify-between border-t border-line/60 text-[11px] text-mutedInk">
          <span className="font-semibold text-ink">{post.display_author}</span>
          <time dateTime={post.published_at || post.created_at}>
            {new Date(post.published_at || post.created_at).toLocaleDateString("en-IN", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </time>
        </div>
      </div>
    </article>
  );
}

