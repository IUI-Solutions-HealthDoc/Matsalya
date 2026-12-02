"use client";

import * as React from "react";
import { Upload, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import { MediaKindFilter } from "./media-types";

export interface MediaHeaderProps {
  kindFilter: MediaKindFilter;
  onKindChange: (kind: MediaKindFilter) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenUpload: () => void;
  totalCount: number;
  /** false in a picker that only takes one kind of file */
  showKindFilter?: boolean;
}

export function MediaHeader({
  kindFilter,
  onKindChange,
  searchQuery,
  onSearchChange,
  onOpenUpload,
  totalCount,
  showKindFilter = true,
}: MediaHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b pb-6">
      {/* Top row: Title and Upload Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            Media Library
            <span className="text-xs font-normal text-muted-foreground rounded-full bg-muted px-2.5 py-0.5">
              {totalCount} {totalCount === 1 ? "asset" : "assets"}
            </span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Manage hospital images, facility tours, lab photos, and compliance PDFs stored in Cloudflare R2 / MinIO.
          </p>
        </div>
        <Button onClick={onOpenUpload} size="sm" className="gap-2 shrink-0">
          <Upload className="h-4 w-4" />
          <span>Upload Media</span>
        </Button>
      </div>

      {/* Bottom row: Filter Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        {showKindFilter && (
          <Tabs<MediaKindFilter>
            tabs={[
              { id: "all", label: "All Files" },
              { id: "image", label: "Images" },
              { id: "document", label: "Documents (PDF)" },
            ]}
            activeTab={kindFilter}
            onChange={onKindChange}
          />
        )}

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search filename or alt text..."
            className="pl-8 pr-8 h-9 text-xs"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

