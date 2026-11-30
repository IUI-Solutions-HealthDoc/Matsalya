"use client";

import React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { NewTabLink } from "@/components/ui/new-tab-link";
import { MediaField } from "@/components/media/media-field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { BLOG_CATEGORIES, type BlogPostItem } from "./types";
import { useBlogEditorForm } from "./use-blog-editor-form";

interface BlogEditorModalProps {
  post: BlogPostItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (post: BlogPostItem) => void;
}

export function BlogEditorModal({
  post,
  isOpen,
  onClose,
  onSaved,
}: BlogEditorModalProps) {
  const {
    isEditing,
    publishHint,
    title,
    slug,
    setSlug,
    category,
    setCategory,
    authorName,
    setAuthorName,
    excerpt,
    setExcerpt,
    content,
    setContent,
    coverMedia,
    setCoverMedia,
    saving,
    handleTitleChange,
    handleSave,
  } = useBlogEditorForm({ post, isOpen, onClose, onSaved });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit: ${post?.title}` : "New Blog Article"}
      description="Write evidence-based fertility knowledge, clinical insights, and patient guides."
      size="xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 w-full">
          <div className="min-w-0 text-xs text-muted-foreground">
            {post && <NewTabLink href={`/blog/preview/${post.id}`}>Preview</NewTabLink>}
            {post?.status === "published" && (
              <p>
                {post.has_pending_changes ? "Saved changes are waiting to be published. " : ""}
                Save Draft keeps the live article as it is until you publish.
              </p>
            )}
            {publishHint && <p>{publishHint}</p>}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => handleSave("draft")} disabled={saving}>
              Save Draft
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={() => handleSave("published")} disabled={saving || publishHint !== null}>
              {saving ? "Publishing..." : "Publish Article"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 pt-1 text-xs pr-1">
        {/* Title & Slug */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label className="font-semibold text-foreground">Article Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. Understanding the IVF Cycle"
              className="w-full rounded-xl border border-input bg-background p-2.5 text-xs text-foreground focus:ring-2 focus:ring-rose/20 focus:border-rose outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-foreground">URL Slug</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="understanding-ivf-cycle"
              className="w-full rounded-xl border border-input bg-background p-2.5 text-xs text-foreground font-mono focus:ring-2 focus:ring-rose/20 focus:border-rose outline-none"
            />
          </div>
        </div>

        {/* Category & Author */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="font-semibold text-foreground">Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-input bg-background p-2.5 text-xs text-foreground focus:ring-2 focus:ring-rose/20 focus:border-rose outline-none"
            >
              {BLOG_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-foreground">
              Author Name <span className="text-muted-foreground font-normal">(defaults to Clinic medical team)</span>
            </label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="e.g. Clinic medical team"
              className="w-full rounded-xl border border-input bg-background p-2.5 text-xs text-foreground focus:ring-2 focus:ring-rose/20 focus:border-rose outline-none"
            />
          </div>
        </div>

        {/* Cover Image */}
        <div className="rounded-xl border border-border bg-card p-3">
          <MediaField
            label="Article Cover Image"
            description="High-resolution banner displayed on the blog hub and article header."
            value={coverMedia}
            onChange={setCoverMedia}
            allowedKind="image"
          />
        </div>

        {/* Excerpt */}
        <div className="space-y-1">
          <label className="font-semibold text-foreground">Short Summary / Excerpt</label>
          <textarea
            rows={2}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Brief overview for the card preview..."
            className="w-full rounded-xl border border-input bg-background p-2.5 text-xs text-foreground focus:ring-2 focus:ring-rose/20 focus:border-rose outline-none resize-none"
          />
        </div>

        {/* TipTap Rich Text Editor */}
        <div className="space-y-1">
          <label className="font-semibold text-foreground">Article Content (Rich Text)</label>
          <RichTextEditor
            value={content}
            onChange={setContent}
            placeholder="Write clinical headings, guidance paragraphs, bullet lists, and links..."
            label="Article content"
          />
        </div>
      </div>
    </Modal>
  );
}
