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
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState("ivf_basics");
  const [authorName, setAuthorName] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState<any>(null);
  const [coverMedia, setCoverMedia] = useState<MediaItem | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (post) {
      setTitle(post.title);
      setSlug(post.slug);
      setCategory(post.category);
      setAuthorName(post.author_name || "");
      setExcerpt(post.excerpt || "");
      setContent(post.content || null);
      setCoverMedia(post.cover_media || null);
    } else {
      setTitle("");
      setSlug("");
      setCategory("ivf_basics");
      setAuthorName("");
      setExcerpt("");
      setContent(null);
      setCoverMedia(null);
    }
  }, [post, isOpen]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isEditing && !slug) {
      setSlug(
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
      toast({
        title: targetStatus === "published" ? "Article Published" : "Draft Saved",
        description: `"${title}" saved successfully.`,
        variant: "success",
      });
      onClose();
    } catch (err: any) {
      toast({ title: "Save Failed", description: err.message || "An error occurred.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return {
    isEditing,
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

