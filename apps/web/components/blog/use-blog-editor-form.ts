import { useState, useEffect } from "react";
import { authFetch } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import type { MediaItem } from "@/components/media/media-types";
import type { BlogPostItem } from "./types";

interface UseBlogEditorFormProps {
  post: BlogPostItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (post: BlogPostItem) => void;
}

export function useBlogEditorForm({
  post,
  isOpen,
  onClose,
  onSaved,
}: UseBlogEditorFormProps) {
  const { toast } = useToast();
  const isEditing = Boolean(post);

  const [title, setTitle] = useState("");
  const [slug, setSlugValue] = useState("");
  // A new post's address follows its whole title until someone types their own
  const [slugEdited, setSlugEdited] = useState(false);
  const setSlug = (val: string) => {
    setSlugValue(val);
    setSlugEdited(true);
  };
  const [category, setCategory] = useState("ivf_basics");
  const [authorName, setAuthorName] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState<any>(null);
  const [coverMedia, setCoverMedia] = useState<MediaItem | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSlugEdited(false);
    if (post) {
      setTitle(post.title);
      setSlugValue(post.slug);
      setCategory(post.category);
      setAuthorName(post.author_name || "");
      setExcerpt(post.excerpt || "");
      setContent(post.content || null);
      setCoverMedia(post.cover_media || null);
    } else {
      setTitle("");
      setSlugValue("");
      setCategory("ivf_basics");
      setAuthorName("");
      setExcerpt("");
      setContent(null);
      setCoverMedia(null);
    }
  }, [post, isOpen]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isEditing && !slugEdited) {
      setSlugValue(
        val
          .toLowerCase()
          .replace(/[^\w\s-]/g, "")
          .replace(/[\s_-]+/g, "-")
          .replace(/^-+|-+$/g, "")
      );
    }
  };

  const handleSave = async (targetStatus: "draft" | "published") => {
    if (!title.trim()) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, any> = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        category,
        author_name: authorName.trim() || undefined,
        excerpt: excerpt.trim() || undefined,
        content: content || null,
        cover_media_id: coverMedia?.id || null,
        status: targetStatus,
      };

      const url = isEditing ? `/api/v1/blog/${post!.id}` : "/api/v1/blog";
      const method = isEditing ? "PATCH" : "POST";
      if (isEditing) payload.lock_version = post!.lock_version;

      const res = await authFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.detail || "Failed to save article");
      }

      const json = await res.json();
      onSaved(json.data);
      const keptLive = targetStatus === "draft" && post?.status === "published";
      toast({
        title: targetStatus === "published" ? "Article Published" : "Draft Saved",
        description: keptLive
          ? "The live article stays as it is until you publish."
          : `"${title}" saved successfully.`,
        variant: "success",
      });
      // After Save Draft the editor stays open, so the post can be published straight away
      if (targetStatus === "published") onClose();
    } catch (err: any) {
      toast({ title: "Save Failed", description: err.message || "An error occurred.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Publish only what was saved as a draft: never a new post or unsaved edits
  const current = [title.trim(), slug.trim(), category, authorName.trim(), excerpt.trim(), content ?? null, coverMedia?.id ?? null];
  const saved = post && [post.title, post.slug, post.category, post.author_name ?? "", post.excerpt ?? "", post.content ?? null, post.cover_media?.id ?? null];
  const dirty = !saved || JSON.stringify(current) !== JSON.stringify(saved);
  const nothingNew = post?.status === "published" && !post.has_pending_changes;
  const publishHint = !post
    ? "Save Draft first, then Publish."
    : dirty
      ? "Save your changes first, then Publish."
      : nothingNew
        ? "Everything saved is already live."
        : null;

  return {
    isEditing,
    publishHint,
    title,
    setTitle,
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
  };
}

