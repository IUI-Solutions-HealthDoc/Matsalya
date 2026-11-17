/* eslint-disable @next/next/no-img-element */
"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GalleryPhoto } from "./page-form";

interface PageGalleryItemProps {
  photo: GalleryPhoto;
  isFirst: boolean;
  isLast: boolean;
  onChange: (photo: GalleryPhoto | null) => void; // null removes it from the gallery
  onMove: (step: -1 | 1) => void;
}

/** One gallery photo: thumbnail, caption, move and remove. */
export function PageGalleryItem({ photo, isFirst, isLast, onChange, onMove }: PageGalleryItemProps) {
  const captionId = `gallery-caption-${photo.media.id}`;
  const name = photo.media.alt_text || photo.media.filename;

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-background p-3 sm:flex-row sm:items-center">
      <img
        src={photo.media.url}
        alt={name}
        className="h-32 w-full shrink-0 rounded-md border object-cover sm:h-16 sm:w-24"
      />
      <div className="min-w-0 flex-1 space-y-1">
        <label htmlFor={captionId} className="text-xs font-semibold text-foreground">
          Caption <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Input
          id={captionId}
          value={photo.caption}
          maxLength={500}
          onChange={(e) => onChange({ ...photo, caption: e.target.value })}
          placeholder="e.g. Embryology lab"
        />
        <p className="truncate text-[11px] text-muted-foreground" title={name}>
          Alt text: {photo.media.alt_text || "none"}
        </p>
      </div>
      <div className="flex shrink-0 justify-end gap-1">
        <Button variant="ghost" size="icon" onClick={() => onMove(-1)} disabled={isFirst} aria-label={`Move earlier: ${name}`}>
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => onMove(1)} disabled={isLast} aria-label={`Move later: ${name}`}>
          <ArrowDown className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onChange(null)}
          className="text-destructive"
          aria-label={`Remove from gallery: ${name}`}
          title="Remove from this page (the image stays in the media library)"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );
}
