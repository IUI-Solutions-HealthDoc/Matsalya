"use client";

import React, { useState, useMemo } from "react";
import { BlogCard } from "./blog-card";
import { BLOG_CATEGORIES, type BlogPostItem } from "./types";
import { Search, BookOpen } from "lucide-react";

interface BlogHubViewProps {
  initialPosts: BlogPostItem[];
}

export function BlogHubView({ initialPosts }: BlogHubViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const filteredPosts = useMemo(() => {
    return initialPosts.filter((post) => {
      const matchesCategory =
        !selectedCategory || post.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesSearch =
        !searchTerm.trim() ||
        post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (post.excerpt && post.excerpt.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [initialPosts, selectedCategory, searchTerm]);

  return (
    <div className="space-y-10">
      {/* Category Tabs & Search Bar Container */}
      <div className="flex flex-col lg:flex-row gap-5 items-stretch lg:items-center justify-between border-b border-line pb-6">
        {/* Category Filter Pills (clean wrap, no Windows scrollbar) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory("")}
            className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
              selectedCategory === ""
                ? "bg-rose text-white shadow-xs"
                : "bg-white text-mutedInk hover:text-ink border border-line hover:border-rose/40"
            }`}
          >
            All Topics
          </button>
          {BLOG_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                selectedCategory === cat.value
                  ? "bg-rose text-white shadow-xs"
                  : "bg-white text-mutedInk hover:text-ink border border-line hover:border-rose/40"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative flex items-center w-full lg:w-72 shrink-0">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-mutedInk/60" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search guides & clinical topics..."
            className="h-10 w-full rounded-full border border-line bg-white pl-9 pr-8 text-xs text-ink placeholder:text-mutedInk/60 shadow-xs focus:border-rose focus:outline-none focus:ring-2 focus:ring-blush-2 transition-all"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-3 text-mutedInk hover:text-ink text-xs p-1"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Grid of Articles */}
      {filteredPosts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredPosts.map((post) => (
            <BlogCard key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-line bg-white p-12 text-center max-w-lg mx-auto">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blush text-rose">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-ink mb-1">No articles found</h3>
          <p className="text-xs text-mutedInk leading-relaxed mb-4">
            {searchTerm || selectedCategory
              ? "We couldn't find any articles matching your search filters. Try resetting your search or choosing another topic."
              : "Educational articles are currently being prepared by our medical team. Check back shortly."}
          </p>
          {(searchTerm || selectedCategory) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setSelectedCategory("");
              }}
              className="inline-flex text-xs font-semibold text-rose hover:underline cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
