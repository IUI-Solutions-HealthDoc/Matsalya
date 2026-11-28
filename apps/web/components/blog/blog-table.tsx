/* eslint-disable @next/next/no-img-element */
"use client";

import React from "react";
import Link from "next/link";
import { BlogStatusBadge } from "./blog-status-badge";
import { BlogCategoryBadge } from "./blog-category-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, ExternalLink, Edit3, Trash2, Image as ImageIcon } from "lucide-react";
import type { BlogPostItem } from "./types";

interface BlogTableProps {
  posts: BlogPostItem[];
  loading: boolean;
  hasFilters: boolean;
  onEditPost: (post: BlogPostItem) => void;
  onDeletePost: (post: BlogPostItem) => void;
}

export function BlogTable({
  posts,
  loading,
  hasFilters,
  onEditPost,
  onDeletePost,
}: BlogTableProps) {
  if (loading) {
    return (
      <div className="p-6 space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen className="h-6 w-6" />}
        title="No articles found"
        description={
          hasFilters
            ? "Try clearing or changing your search filters to find articles."
            : "No blog articles written yet. Click 'Create Article' to start your first draft."
        }
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 border-b border-border text-muted-foreground font-semibold uppercase tracking-wider">
          <tr>
            <th className="py-3 px-4">Article</th>
            <th className="py-3 px-4">Category</th>
            <th className="py-3 px-4">Author</th>
            <th className="py-3 px-4">Status</th>
            <th className="py-3 px-4">Date</th>
            <th className="py-3 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {posts.map((post) => (
            <tr
              key={post.id}
              className="hover:bg-muted/30 transition-colors cursor-pointer"
              onClick={() => onEditPost(post)}
            >
              {/* Cover & Title */}
              <td className="py-3 px-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-14 rounded-lg bg-muted border border-border overflow-hidden shrink-0 flex items-center justify-center">
                    {post.cover_media?.url ? (
                      <img
                        src={post.cover_media.url}
                        alt={post.cover_media.alt_text || post.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4 text-muted-foreground/60" />
                    )}
                  </div>
                  <div className="min-w-0 max-w-xs sm:max-w-md">
                    <span className="font-semibold text-foreground truncate block text-sm">
                      {post.title}
                    </span>
                    <span className="text-[11px] text-muted-foreground font-mono truncate block">
                      /{post.slug}
                    </span>
                  </div>
                </div>
              </td>

              {/* Category */}
              <td className="py-3 px-4">
                <BlogCategoryBadge category={post.category} />
              </td>

              {/* Author */}
              <td className="py-3 px-4 text-muted-foreground font-medium whitespace-nowrap">
                {post.display_author}
              </td>

              {/* Status */}
              <td className="py-3 px-4 whitespace-nowrap">
                <BlogStatusBadge status={post.status} />
                {post.has_pending_changes && (
                  <p className="mt-1 text-[11px] text-amber-700">Unpublished changes</p>
                )}
              </td>

              {/* Date */}
              <td className="py-3 px-4 whitespace-nowrap text-muted-foreground">
                {new Date(post.published_at || post.created_at).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </td>

              {/* Actions */}
              <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-end gap-1.5">
                  {post.status === "published" && (
                    <Link
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      title="View live article"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-2.5 text-xs rounded-lg gap-1"
                    onClick={() => onEditPost(post)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 w-8 p-0 text-xs rounded-lg text-destructive hover:bg-destructive/10 border-destructive/20"
                    onClick={() => onDeletePost(post)}
                    title="Delete article"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

