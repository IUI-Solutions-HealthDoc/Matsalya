"use client";

import { useState, useEffect, useCallback } from "react";
import { authFetch } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import type { BlogPostItem } from "./types";

export function useBlogAdmin() {
  const { toast } = useToast();
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  // Editor Modal state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<BlogPostItem | null>(null);

  // Delete Confirm state
  const [deletingPost, setDeletingPost] = useState<BlogPostItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
        status: statusFilter,
      });
      if (categoryFilter) params.append("category", categoryFilter);
      if (searchTerm.trim()) params.append("q", searchTerm.trim());

      const res = await authFetch(`/api/v1/blog/admin?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setPosts(json.data || []);
        setTotal(json.meta?.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, categoryFilter, searchTerm]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const handleOpenCreate = () => {
    setEditingPost(null);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (post: BlogPostItem) => {
    setEditingPost(post);
    setIsEditorOpen(true);
  };

  const handleSaved = (saved: BlogPostItem) => {
    setPosts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [saved, ...prev];
    });
    setEditingPost(saved); // the editor stays open after Save Draft, so Preview and Publish use it
    fetchPosts();
  };

  const confirmDelete = async () => {
    if (!deletingPost) return;
    setIsDeleting(true);
    try {
      const res = await authFetch(`/api/v1/blog/${deletingPost.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast({
          title: "Article Deleted",
          description: `"${deletingPost.title}" has been deleted.`,
          variant: "default",
        });
        setPosts((prev) => prev.filter((p) => p.id !== deletingPost.id));
        setTotal((prev) => Math.max(0, prev - 1));
        setDeletingPost(null);
      } else {
        toast({
          title: "Delete Failed",
          description: "Could not delete article.",
          variant: "destructive",
        });
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return {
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
  };
}

