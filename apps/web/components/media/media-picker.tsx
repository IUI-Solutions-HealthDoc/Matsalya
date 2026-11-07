"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Tabs, TabItem } from "@/components/ui/tabs";
import { MediaItem } from "./media-types";
import { useMediaLibrary } from "./use-media-library";
import { MediaHeader } from "./media-header";
import { MediaGrid } from "./media-grid";
import { MediaUploadForm } from "./media-upload-form";

export interface MediaPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (media: MediaItem) => void;
  title?: string;
  allowedKind?: "all" | "image" | "document";
}

type PickerTab = "library" | "upload";

/**
 * Reusable MediaPicker Modal (Milestone 9)
 * Used across the Admin CMS (Treatments, Success Stories, Static Pages, Facility Gallery)
 * to select an existing media asset or upload and attach a new one directly on the fly.
 */
export function MediaPicker({
  isOpen,
  onClose,
  onSelect,
  title = "Select Media Asset",
  allowedKind = "image",
}: MediaPickerProps) {
  const [activeTab, setActiveTab] = React.useState<PickerTab>("library");
  const [picked, setPicked] = React.useState<MediaItem | null>(null);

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
    uploadMedia,
  } = useMediaLibrary();

  // Sync initial kind filter based on allowedKind
  React.useEffect(() => {
    if (allowedKind !== "all") {
      setKindFilter(allowedKind);
    }
  }, [allowedKind, setKindFilter]);

  // Reset tab and selection when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setActiveTab("library");
      setPicked(null);
    }
  }, [isOpen]);

  const handleConfirm = () => {
    if (picked) {
      onSelect(picked);
      onClose();
    }
  };

  const tabs: TabItem<PickerTab>[] = [
    { id: "library", label: "Existing Library", count: meta.total },
    { id: "upload", label: "Upload New" },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description="Choose an existing asset from the hospital library or upload a new file."
      size="xl"
    >
      <div className="flex flex-col gap-4">
        {/* Navigation Tabs */}
        <div className="flex items-center justify-between border-b pb-3">
          <Tabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(tabId) => setActiveTab(tabId)}
          />
        </div>

        {/* Tab 1: Library Browser */}
        {activeTab === "library" && (
          <div className="flex flex-col gap-4">
            <MediaHeader
              kindFilter={kindFilter}
              onKindChange={setKindFilter}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onOpenUpload={() => setActiveTab("upload")}
              totalCount={meta.total}
            />

            <div className="max-h-[48vh] overflow-y-auto pr-1">
              <MediaGrid
                items={items}
                meta={meta}
                isLoading={isLoading}
                onSelect={(media) => setPicked(media)}
                onDelete={() => {}} // Deletion disabled in picker mode for referential safety
                onOpenUpload={() => setActiveTab("upload")}
                onPageChange={setCurrentPage}
                hasSearchQuery={Boolean(searchQuery)}
              />
            </div>

            {/* Footer with Selected Preview & Confirmation */}
            <div className="flex items-center justify-between border-t pt-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground truncate max-w-sm">
                {picked ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-foreground truncate">
                      Selected: {picked.filename}
                    </span>
                  </>
                ) : (
                  <span>Click any asset above to select</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>
                  Cancel
                </Button>
                <Button size="sm" onClick={handleConfirm} disabled={!picked}>
                  Attach Selected
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Inline Upload Dropzone */}
        {activeTab === "upload" && (
          <div className="py-2">
            <MediaUploadForm
              onUpload={uploadMedia}
              allowedKind={allowedKind}
              submitLabel="Upload & Attach"
              onSuccess={(uploaded) => {
                onSelect(uploaded);
                onClose();
              }}
              onCancel={() => setActiveTab("library")}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
