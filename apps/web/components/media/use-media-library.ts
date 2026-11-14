"use client";

import { useState, useEffect, useCallback } from "react";
import { authFetch } from "@/lib/api";
import { MediaItem, MediaKindFilter, PaginationMeta } from "./media-types";

// Media routes are admin-only: authFetch sends the login cookie (relative URLs go
// through the Next.js proxy, same-origin) and refreshes an expired session once

export function useMediaLibrary() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, page_size: 20, total: 0 });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [kindFilter, setKindFilter] = useState<MediaKindFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modals state
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [mediaToDelete, setMediaToDelete] = useState<MediaItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Fetch Media List
  const fetchMedia = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        page_size: "20",
      });

      if (kindFilter !== "all") {
        params.append("kind", kindFilter);
      }
      if (searchQuery.trim()) {
        params.append("q", searchQuery.trim());
      }

      const res = await authFetch(`/api/v1/media?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`Failed to load media assets (${res.status})`);
      }
      const json = await res.json();
      setItems(json.data || []);
      setMeta(json.meta || { page: 1, page_size: 20, total: 0 });
    } catch (err: any) {
      setError(err.message || "Failed to load media assets");
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, kindFilter, searchQuery]);

  useEffect(() => {
    fetchMedia();
  }, [fetchMedia]);

  // Upload handler
  const uploadMedia = async (file: File, altText?: string): Promise<MediaItem> => {
    const formData = new FormData();
    formData.append("file", file);
    if (altText) {
      formData.append("alt_text", altText);
    }

    const res = await authFetch("/api/v1/media/upload", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const message =
        errJson.error?.message ||
        errJson.detail ||
        `Upload failed with status code ${res.status}`;
      throw new Error(message);
    }

    const json = await res.json();
    const uploaded: MediaItem = json.data;
    
    // Refresh list and return uploaded item
    await fetchMedia();
    return uploaded;
  };

  // Delete handler
  const confirmDelete = async () => {
    if (!mediaToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await authFetch(`/api/v1/media/${mediaToDelete.id}`, {
        method: "DELETE",
      });

      if (res.status === 409) {
        const json = await res.json().catch(() => ({}));
        throw new Error(
          json.detail ||
            "Cannot delete media: it is currently attached to one or more pages/stories."
        );
      }

      if (!res.ok && res.status !== 204) {
        throw new Error(`Failed to delete media (${res.status})`);
      }

      // Close modal and refresh list
      setMediaToDelete(null);
      await fetchMedia();
    } catch (err: any) {
      setDeleteError(err.message || "An error occurred while deleting media.");
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    items,
    meta,
    isLoading,
    error,
    kindFilter,
    setKindFilter,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    isUploadOpen,
    setIsUploadOpen,
    selectedMedia,
    setSelectedMedia,
    mediaToDelete,
    setMediaToDelete,
    deleteError,
    setDeleteError,
    isDeleting,
    confirmDelete,
    uploadMedia,
    refresh: fetchMedia,
  };
}

