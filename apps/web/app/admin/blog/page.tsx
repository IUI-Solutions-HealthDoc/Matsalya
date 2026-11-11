"use client";

import React from "react";
import { BlogTable } from "@/components/blog/blog-table";
import { BlogEditorModal } from "@/components/blog/blog-editor-modal";
import { useBlogAdmin } from "@/components/blog/use-blog-admin";
import { BLOG_CATEGORIES } from "@/components/blog/types";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Plus, Search, ChevronLeft, ChevronRight } from "lucide-react";

const STATUS_FILTERS = [
  { label: "All Articles", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "draft" },
];

export default function AdminBlogPage() {
  const {
    posts,
    total,
    page,
    setPage,
    pageSize,
    statusFilter,
    setStatusFilter,
    categoryFilter,
    setCategoryFilter,
    searchTerm,
    setSearchTerm,
    loading,
    isEditorOpen,
    setIsEditorOpen,
    editingPost,
    handleOpenCreate,
    handleOpenEdit,
    handleSaved,
    deletingPost,
    setDeletingPost,
    isDeleting,
    confirmDelete,
  } = useBlogAdmin();

  const totalPages = Math.ceil(total / pageSize) || 1;

  return (
    <div className="container py-8 max-w-7xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Blog &amp; Knowledge Hub
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Publish educational articles, clinical insights, and patient guides for fertility care.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleOpenCreate}
          className="rounded-full px-4 gap-1.5 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Create Article
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Status Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {STATUS_FILTERS.map((f) => (
            <Button
              key={f.value}
              variant={statusFilter === f.value ? "primary" : "outline"}
              size="sm"
              onClick={() => {
                setStatusFilter(f.value);
                setPage(1);
              }}
              className="text-xs whitespace-nowrap rounded-full"
            >
              {f.label}
            </Button>
          ))}
        </div>

        {/* Category Dropdown & Search Input */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full sm:w-auto rounded-full border border-border bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-rose/20 cursor-pointer"
          >
            <option value="">All Categories</option>
            {BLOG_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="relative flex items-center w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, summary..."
              className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground shadow-xs transition-colors focus:border-rose focus:outline-none focus:ring-1 focus:ring-rose/20"
            />
            {searchTerm && (
              <button
                onClick={() => {
                  setSearchTerm("");
                  setPage(1);
                }}
                className="absolute right-3 text-muted-foreground hover:text-foreground text-xs p-1"
              >
                ×
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table Container */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
        <BlogTable
          posts={posts}
          loading={loading}
          hasFilters={Boolean(statusFilter !== "all" || categoryFilter || searchTerm)}
          onEditPost={handleOpenEdit}
          onDeletePost={setDeletingPost}
        />

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20 text-xs">
            <span className="text-muted-foreground">
              Page <b>{page}</b> of <b>{totalPages}</b> ({total} articles)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Blog Editor Modal */}
      <BlogEditorModal
        post={editingPost}
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        onSaved={handleSaved}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingPost)}
        onClose={() => setDeletingPost(null)}
        onConfirm={confirmDelete}
        title="Delete Blog Article?"
        description={`Are you sure you want to delete "${deletingPost?.title}"? This will unpublish the article and remove it from the knowledge hub.`}
        confirmLabel="Delete Article"
        isLoading={isDeleting}
        isDestructive={true}
      />
    </div>
  );
}
