"use client";

import { useState } from "react";
import { Images, Plus } from "lucide-react";
import { MediaPicker } from "@/components/media/media-picker";
import type { MediaItem } from "@/components/media/media-types";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { MAX_GALLERY_PHOTOS, type GalleryPhoto } from "./page-form";
import { PageGalleryItem } from "./page-gallery-item";

interface PageGalleryCardProps {
  photos: GalleryPhoto[];
  isLive: boolean;
  onChange: (photos: GalleryPhoto[]) => void;
}

/** The About / Facility photo gallery. Saved and published with the rest of the page. */
export function PageGalleryCard({ photos, isLive, onChange }: PageGalleryCardProps) {
  const { toast } = useToast();
  const [picking, setPicking] = useState(false);
  const full = photos.length >= MAX_GALLERY_PHOTOS;

  function add(media: MediaItem) {
    if (photos.some((p) => p.media.id === media.id)) {
      toast({ title: "This photo is already in the gallery", variant: "destructive" });
      return;
    }
    onChange([...photos, { media, caption: "" }]);
  }

  function update(index: number, photo: GalleryPhoto | null) {
    const next = [...photos];
    if (photo) next[index] = photo;
    else next.splice(index, 1);
    onChange(next);
  }

  function move(index: number, step: -1 | 1) {
    const next = [...photos];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    onChange(next);
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">Photo gallery</h2>
          <p className="text-xs text-muted-foreground">
            {isLive
              ? "Photo changes show on the website after you publish them."
              : "Saved with the page, and shown once the page is published."}
          </p>
        </div>
        <Button variant="outline" size="sm" className="h-9 gap-1.5" onClick={() => setPicking(true)} disabled={full}>
          <Plus className="h-4 w-4" />
          Add photo
        </Button>
      </div>

      <div className="p-4">
        {photos.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-6 text-center text-muted-foreground">
            <Images className="h-6 w-6" />
            <p className="text-xs">No photos yet. Click &lsquo;Add photo&rsquo; to choose or upload one.</p>
          </div>
        ) : (
          <ol className="space-y-3">
            {photos.map((photo, index) => (
              <PageGalleryItem
                key={photo.media.id}
                photo={photo}
                isFirst={index === 0}
                isLast={index === photos.length - 1}
                onChange={(next) => update(index, next)}
                onMove={(step) => move(index, step)}
              />
            ))}
          </ol>
        )}
        {full && (
          <p className="mt-3 text-xs text-muted-foreground">
            The gallery holds up to {MAX_GALLERY_PHOTOS} photos.
          </p>
        )}
      </div>

      <MediaPicker
        isOpen={picking}
        onClose={() => setPicking(false)}
        onSelect={add}
        allowedKind="image"
        title="Add a photo to the gallery"
      />
    </section>
  );
}
