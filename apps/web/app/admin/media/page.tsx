"use client";

import * as React from "react";
import { useMediaLibrary } from "@/components/media/use-media-library";
import { MediaHeader } from "@/components/media/media-header";
import { MediaGrid } from "@/components/media/media-grid";
import { MediaUploadModal } from "@/components/media/media-upload-modal";
import { MediaDetailModal } from "@/components/media/media-detail-modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export default function AdminMediaPage() {
  const {
    items,
    meta,
    isLoading,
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
  } = useMediaLibrary();

  return (
    <div className="flex flex-col gap-6">
      {/* Header, Filters & Search */}
      <MediaHeader
        kindFilter={kindFilter}
        onKindChange={setKindFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenUpload={() => setIsUploadOpen(true)}
        totalCount={meta.total}
      />

      {/* Grid of Media Assets */}
      <MediaGrid
        items={items}
        meta={meta}
        isLoading={isLoading}
        onSelect={(media) => setSelectedMedia(media)}
        onDelete={(media) => {
          setDeleteError(null);
          setMediaToDelete(media);
        }}
        onOpenUpload={() => setIsUploadOpen(true)}
        onPageChange={setCurrentPage}
        hasSearchQuery={Boolean(searchQuery)}
      />

      {/* Upload Modal */}
      <MediaUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUpload={uploadMedia}
      />

      {/* Asset Detail & Inspection Modal */}
      <MediaDetailModal
        media={selectedMedia}
        onClose={() => setSelectedMedia(null)}
        onDelete={(media) => {
          setSelectedMedia(null);
          setDeleteError(null);
          setMediaToDelete(media);
        }}
      />

      {/* Safe Delete Confirmation Dialog with 409 Conflict Protection */}
      <ConfirmDialog
        isOpen={Boolean(mediaToDelete)}
        onClose={() => {
          if (!isDeleting) {
            setMediaToDelete(null);
            setDeleteError(null);
          }
        }}
        onConfirm={confirmDelete}
        title="Delete Media Asset"
        description={
          mediaToDelete
            ? `Are you sure you want to permanently delete "${mediaToDelete.filename}"? This action cannot be undone.`
            : "Are you sure you want to delete this media?"
        }
        confirmLabel="Delete Asset"
        isDestructive={true}
        isLoading={isDeleting}
        errorMessage={deleteError}
      />
    </div>
  );
}
