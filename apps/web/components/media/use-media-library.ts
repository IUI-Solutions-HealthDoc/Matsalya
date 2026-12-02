"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { authFetch } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { MediaItem, MediaKindFilter, PaginationMeta } from "./media-types";

// Media routes are admin-only: authFetch sends the login cookie (relative URLs go
// through the Next.js proxy, same-origin) and refreshes an expired session once

/** initialKind: a picker that only takes images starts on images, so it never shows other files. */
export function useMediaLibrary(initialKind: MediaKindFilter = "all") {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, page_size: 20, total: 0 });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0); // an older list answering late must not replace a newer one

  // Filters
  const [kindFilter, setKindFilter] = useState<MediaKindFilter>(initialKind);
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
    const request = ++latestRequest.current;
    const isLatest = () => request === latestRequest.current;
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
      if (!isLatest()) return;
      setItems(json.data || []);
      setMeta(json.meta || { page: 1, page_size: 20, total: 0 });
    } catch (err: any) {
      if (isLatest()) setError(err.message || "Failed to load media assets");
    } finally {
      if (isLatest()) setIsLoading(false);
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
      throw new Error(apiErrorMessage(errJson, `Upload failed (${res.status}).`, res));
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

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(json, `Failed to delete media (${res.status}).`, res));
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

