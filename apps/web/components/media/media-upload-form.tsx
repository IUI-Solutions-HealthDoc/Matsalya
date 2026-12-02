/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { UploadCloud, File as FileIcon, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MediaItem } from "./media-types";

export interface MediaUploadFormProps {
  onUpload: (file: File, altText?: string) => Promise<MediaItem>;
  onSuccess?: (item: MediaItem) => void;
  onCancel?: () => void;
  submitLabel?: string;
  allowedKind?: "all" | "image" | "document";
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function MediaUploadForm({
  onUpload,
  onSuccess,
  onCancel,
  submitLabel = "Upload Asset",
  allowedKind = "all",
}: MediaUploadFormProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [altText, setAltText] = React.useState<string>("");
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isUploading, setIsUploading] = React.useState<boolean>(false);
  const [isDragOver, setIsDragOver] = React.useState<boolean>(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const resetState = () => {
    setFile(null);
    setAltText("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setError(null);
    setIsUploading(false);
  };

  const validateAndSetFile = (selectedFile: File) => {
    setError(null);

    if (allowedKind === "image" && !selectedFile.type.startsWith("image/")) {
      setError("Please select an image file (JPEG, PNG, or WebP).");
      return;
    }
    if (allowedKind === "document" && selectedFile.type !== "application/pdf") {
      setError("Please select a PDF document.");
      return;
    }
    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      setError("Unsupported format. Allowed: JPEG, PNG, WebP, PDF.");
      return;
    }
    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File exceeds maximum allowed size of 10MB.");
      return;
    }

    setFile(selectedFile);
    if (selectedFile.type.startsWith("image/")) {
      const url = URL.createObjectURL(selectedFile);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a file to upload.");
      return;
    }

    const isImage = file.type.startsWith("image/");
    if (isImage && (!altText || !altText.trim())) {
      setError("Alt text is required for image accessibility.");
      return;
    }

    setIsUploading(true);
    setError(null);
    try {
      const uploaded = await onUpload(file, isImage ? altText.trim() : undefined);
      resetState();
      onSuccess?.(uploaded);
    } catch (err: any) {
      setError(err.message || "Failed to upload file. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const isImage = file?.type.startsWith("image/");

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* Drag & Drop Box */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
          isDragOver
            ? "border-primary bg-primary/5"
            : file
            ? "border-emerald-500/50 bg-emerald-500/5"
            : "border-border hover:border-primary/50 bg-muted/20"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={
            allowedKind === "image"
              ? ".jpg,.jpeg,.png,.webp"
              : allowedKind === "document"
              ? ".pdf"
              : ".jpg,.jpeg,.png,.webp,.pdf"
          }
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              validateAndSetFile(e.target.files[0]);
            }
          }}
        />

        {file ? (
          <div className="flex flex-col items-center gap-2">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Upload preview"
                className="h-28 w-auto rounded object-cover border"
              />
            ) : (
              <FileIcon className="h-10 w-10 text-primary" />
            )}
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
              <span className="truncate max-w-xs">{file.name}</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {(file.size / 1024 / 1024).toFixed(2)} MB · Click to choose different file
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <UploadCloud className="h-10 w-10 text-primary/60" />
            <p className="text-xs font-medium text-foreground">
              Drag and drop your file here, or <span className="text-primary underline">browse</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              Supported: {allowedKind === "image" ? "JPEG, PNG, WebP" : allowedKind === "document" ? "PDF" : "JPEG, PNG, WebP, PDF"} (Max 10 MB)
            </p>
          </div>
        )}
      </div>

      {/* Alt Text Input (Required for images) */}
      {file && isImage && (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-foreground flex items-center justify-between">
            <span>
              Accessibility Alt Text <span className="text-destructive">*</span>
            </span>
            <span className="text-[11px] font-normal text-muted-foreground">
              Describes image for screen readers & SEO
            </span>
          </label>
          <Input
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            maxLength={500}
            placeholder="e.g. Cleanroom embryology station with laminar airflow cabinet"
            className="text-xs"
            required
          />
        </div>
      )}

      {/* Error Alert Box */}
      {error && (
        <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-2 border-t pt-4">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={isUploading}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          disabled={!file || isUploading || (isImage && !altText.trim())}
        >
          {isUploading ? "Uploading to Storage..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}

