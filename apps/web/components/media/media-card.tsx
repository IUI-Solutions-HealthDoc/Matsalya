/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import Image from "next/image";
import { FileText, Copy, Check, Eye } from "lucide-react";
import { MediaItem } from "./media-types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface MediaCardProps {
  media: MediaItem;
  onSelect: (media: MediaItem) => void;
  onDelete?: (media: MediaItem) => void;
  isSelected?: boolean;
}

function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function MediaCard({ media, onSelect, isSelected = false }: MediaCardProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(media.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isImage = media.kind === "image";
  const ext = media.filename.split(".").pop()?.toUpperCase() || "FILE";

  return (
    <div
      onClick={() => onSelect(media)}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm hover:shadow-md transition-all cursor-pointer",
        isSelected
          ? "border-primary bg-primary/5 shadow-lg ring-2 ring-primary"
          : "border-border hover:border-primary/40"
      )}
    >
      {isSelected && (
        <span className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
          <Check className="h-4 w-4" aria-hidden />
          <span className="sr-only">Selected</span>
        </span>
      )}
      {/* Thumbnail Aspect Box */}
      <div className="relative aspect-video w-full overflow-hidden bg-muted/40 flex items-center justify-center">
        {isImage ? (
          <img
            src={media.url}
            alt={media.alt_text || media.filename}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
            <FileText className="h-10 w-10 text-primary/70" />
            <span className="text-[10px] font-mono tracking-wider font-semibold uppercase">
              {ext}
            </span>
          </div>
        )}

        {/* Hover Quick Overlay Actions */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
          <Button
            size="icon"
            variant="secondary"
            className="h-8 w-8 bg-white/90 text-foreground hover:bg-white"
            onClick={handleCopy}
            title={copied ? "Copied!" : "Copy direct URL"}
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          </Button>
          <Button
            size="icon"
            variant="secondary"
            className="h-8 w-8 bg-white/90 text-foreground hover:bg-white"
            onClick={() => onSelect(media)}
            title="Inspect Details"
          >
            <Eye className="h-4 w-4" />
          </Button>
        </div>

        {/* Format Tag */}
        <div className="absolute top-2 left-2 pointer-events-none">
          <Badge variant={isImage ? "default" : "secondary"} className="text-[10px] font-mono px-1.5 py-0 shadow-sm backdrop-blur-md">
            {ext}
          </Badge>
        </div>
      </div>

      {/* Meta Footer */}
      <div className="p-3 flex flex-col gap-1">
        <h4 className="text-xs font-semibold truncate text-foreground" title={media.filename}>
          {media.filename}
        </h4>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{formatBytes(media.size)}</span>
          {isImage && media.width && media.height ? (
            <span className="font-mono">{media.width}×{media.height}</span>
          ) : (
            <span>Document</span>
          )}
        </div>
      </div>
    </div>
  );
}
