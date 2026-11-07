"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { MediaItem } from "./media-types";
import { MediaUploadForm } from "./media-upload-form";

export interface MediaUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (file: File, altText?: string) => Promise<MediaItem>;
}

export function MediaUploadModal({ isOpen, onClose, onUpload }: MediaUploadModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload Media Asset"
      description="Upload an image (JPEG, PNG, WebP) or document (PDF). Images are stripped of EXIF and require alt text."
      size="md"
    >
      <div className="mt-2">
        <MediaUploadForm
          onUpload={onUpload}
          onSuccess={() => onClose()}
          onCancel={onClose}
          submitLabel="Upload Asset"
        />
      </div>
    </Modal>
  );
}
