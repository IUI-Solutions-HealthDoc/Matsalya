"use client";

import * as React from "react";
import { Image as ImageIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { MediaItem, PaginationMeta } from "./media-types";
import { MediaCard } from "./media-card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export interface MediaGridProps {
  items: MediaItem[];
  meta: PaginationMeta;
  isLoading: boolean;
  onSelect: (media: MediaItem) => void;
  onDelete?: (media: MediaItem) => void;
  onOpenUpload: () => void;
  onPageChange: (newPage: number) => void;
  hasSearchQuery: boolean;
  selectedId?: string; // a picker's current choice, highlighted
}

export function MediaGrid({
  items,
  meta,
  isLoading,
  onSelect,
  onOpenUpload,
  onPageChange,
  hasSearchQuery,
  selectedId,
}: MediaGridProps) {
  // Skeleton Loading Grid
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 pt-4">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-lg border p-2">
            <Skeleton className="aspect-video w-full rounded" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  // Zero-State / Empty Library
  if (items.length === 0) {
    return (
      <div className="pt-6">
        <EmptyState
          icon={<ImageIcon className="h-7 w-7" />}
          title={hasSearchQuery ? "No matching assets found" : "Your media library is empty"}
          description={
            hasSearchQuery
              ? "Try adjusting your search keywords or clearing your active filters."
              : "Upload hospital photos, lab equipment pictures, doctor/story media, or PDF certificates to get started."
          }
          action={
            !hasSearchQuery && (
              <Button size="sm" onClick={onOpenUpload}>
                Upload First Asset
              </Button>
            )
          }
        />
      </div>
    );
  }

  const totalPages = Math.ceil(meta.total / meta.page_size) || 1;

  return (
    <div className="flex flex-col gap-6 pt-4">
      {/* Responsive Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {items.map((item) => (
          <MediaCard
            key={item.id}
            media={item}
            onSelect={onSelect}
            isSelected={item.id === selectedId}
          />
        ))}
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
          <span>
            Showing {(meta.page - 1) * meta.page_size + 1} to{" "}
            {Math.min(meta.page * meta.page_size, meta.total)} of {meta.total} assets
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              onClick={() => onPageChange(meta.page - 1)}
              disabled={meta.page <= 1}
            >
              <ChevronLeft className="h-3.5 w-3.5 mr-1" />
              Previous
            </Button>
            <span className="px-2 font-mono">
              {meta.page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="xs"
              onClick={() => onPageChange(meta.page + 1)}
              disabled={meta.page >= totalPages}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

