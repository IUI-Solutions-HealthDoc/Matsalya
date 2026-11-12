/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { Image as ImageIcon, FileText, X, RefreshCw, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MediaItem } from "./media-types";
import { MediaPicker } from "./media-picker";

export interface MediaFieldProps {
  label?: string;
  description?: string;
  value: MediaItem | null;
  onChange: (media: MediaItem | null) => void;
  allowedKind?: "all" | "image" | "document";
  required?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function MediaField({
  label = "Featured Image",
  description = "Select an existing image from the hospital library or upload a new one.",
  value,
  onChange,
  allowedKind = "image",
  required = false,
}: MediaFieldProps) {
  const [isPickerOpen, setIsPickerOpen] = React.useState(false);
  const [detachedNotice, setDetachedNotice] = React.useState(false);

  const handleDetach = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
    setDetachedNotice(true);
    setTimeout(() => setDetachedNotice(false), 3500);
  };

  const isImage = value?.kind === "image";

  return (
    <div className="flex flex-col gap-2 w-full min-w-0">
      {/* Field Label & Description */}
      <div>
        <label className="text-sm font-semibold text-foreground flex items-center gap-1">
          <span>{label}</span>
          {required && <span className="text-destructive">*</span>}
        </label>
        {description && (
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{description}</p>
        )}
      </div>

      {/* Detached Local Notification Banner */}
      {detachedNotice && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 p-2.5 text-xs text-emerald-800 flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Detached from page. The asset remains safe in your hospital Media Library.
          </span>
        </div>
      )}

      {/* Selected Media Card or Empty Drop Area */}
      {value ? (
        <div className="relative flex flex-col gap-3 rounded-lg border bg-card p-3 shadow-sm border-border w-full min-w-0">
          {/* Top row: Thumbnail preview + Metadata info */}
          <div className="flex items-center gap-3 w-full min-w-0">
            <div className="relative h-16 w-20 sm:h-18 sm:w-24 shrink-0 overflow-hidden rounded-md border bg-muted/30 flex items-center justify-center">
              {isImage ? (
                <img
                  src={value.url}
                  alt={value.alt_text || value.filename}
                  className="h-full w-full object-cover"
                />
              ) : (
                <FileText className="h-8 w-8 text-primary/70" />
              )}
              <Badge
                variant="secondary"
                className="absolute bottom-1 right-1 text-[9px] font-mono px-1 py-0 backdrop-blur-md bg-black/60 text-white"
              >
                {value.mime_type.split("/")[1]?.toUpperCase()}
              </Badge>
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0 overflow-hidden">
              <p
                className="text-xs font-semibold text-foreground truncate"
                title={value.filename}
              >
                {value.filename}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                {formatBytes(value.size)}
                {value.width && value.height && ` · ${value.width} × ${value.height} px`}
              </p>
              {value.alt_text && (
                <p
                  className="text-[11px] text-muted-foreground italic truncate mt-0.5"
                  title={value.alt_text}
                >
                  Alt: &ldquo;{value.alt_text}&rdquo;
                </p>
              )}
            </div>
          </div>

          {/* Bottom row: Actions pinned to action strip */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border/50">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setIsPickerOpen(true)}
              className="gap-1 text-xs"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Replace</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleDetach}
              title="Remove from this page (does NOT delete from library)"
              className="gap-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <X className="h-3.5 w-3.5" />
              <span>Detach</span>
            </Button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => setIsPickerOpen(true)}
          className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border hover:border-primary/50 bg-muted/10 p-6 text-center cursor-pointer transition-colors w-full"
        >
          <ImageIcon className="h-8 w-8 text-muted-foreground/60 mb-2" />
          <p className="text-xs font-semibold text-foreground">
            No image attached to this page
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 mb-3">
            Choose an existing image from the hospital library or upload a new one
          </p>
          <Button type="button" size="xs" variant="outline" className="text-xs">
            Choose or Upload Image
          </Button>
        </div>
      )}

      {/* MediaPicker Modal */}
      <MediaPicker
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onSelect={(media) => {
          onChange(media);
          setDetachedNotice(false);
        }}
        allowedKind={allowedKind}
        title={`Select ${label}`}
      />
    </div>
  );
}
