/* eslint-disable @next/next/no-img-element */
"use client";

import * as React from "react";
import { FileText, Copy, Check, Trash2, ExternalLink, Calendar, HardDrive, Maximize2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MediaItem } from "./media-types";

export interface MediaDetailModalProps {
  media: MediaItem | null;
  onClose: () => void;
  onDelete: (media: MediaItem) => void;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function MediaDetailModal({ media, onClose, onDelete }: MediaDetailModalProps) {
  const [copied, setCopied] = React.useState(false);

  if (!media) return null;

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(media.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isImage = media.kind === "image";
  const formattedDate = new Date(media.created_at).toLocaleString();

  return (
    <Modal
      isOpen={Boolean(media)}
      onClose={onClose}
      title="Asset Details"
      description={`Inspecting ${media.filename}`}
      size="lg"
    >
      <div className="flex flex-col md:flex-row gap-6 pt-2">
        {/* Visual Preview */}
        <div className="flex-1 flex flex-col items-center justify-center rounded-lg border bg-muted/20 p-4 overflow-hidden min-h-[240px]">
          {isImage ? (
            <img
              src={media.url}
              alt={media.alt_text || media.filename}
              className="max-h-[320px] w-auto rounded object-contain shadow-sm"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-muted-foreground p-6">
              <FileText className="h-16 w-16 text-primary/70" />
              <p className="text-xs font-semibold">{media.filename}</p>
              <a
                href={media.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary underline flex items-center gap-1"
              >
                <span>View Document</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>

        {/* Metadata Details */}
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Filename
              </span>
              <p className="text-sm font-semibold text-foreground break-all">{media.filename}</p>
            </div>

            {isImage && (
              <div>
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Alt Text (Accessibility)
                </span>
                <p className="text-xs text-foreground bg-muted/40 rounded p-2 border border-border/50">
                  {media.alt_text || "None provided"}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[11px] text-muted-foreground">Type & Format</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Badge variant="outline" className="text-[10px] font-mono">
                    {media.mime_type}
                  </Badge>
                </div>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground">File Size</span>
                <p className="font-semibold text-foreground mt-0.5 flex items-center gap-1">
                  <HardDrive className="h-3 w-3 text-muted-foreground" />
                  {formatBytes(media.size)}
                </p>
              </div>

              {isImage && media.width && media.height && (
                <div>
                  <span className="text-[11px] text-muted-foreground">Dimensions</span>
                  <p className="font-mono text-foreground mt-0.5 flex items-center gap-1">
                    <Maximize2 className="h-3 w-3 text-muted-foreground" />
                    {media.width} × {media.height} px
                  </p>
                </div>
              )}

              <div>
                <span className="text-[11px] text-muted-foreground">Uploaded At</span>
                <p className="text-foreground mt-0.5 flex items-center gap-1 text-[11px]">
                  <Calendar className="h-3 w-3 text-muted-foreground" />
                  {formattedDate}
                </p>
              </div>

              <div>
                <span className="text-[11px] text-muted-foreground">Usage Status</span>
                <div className="mt-0.5">
                  {(media.reference_count ?? 0) > 0 ? (
                    <Badge variant="secondary" className="bg-amber-100 text-amber-800 border-amber-300 text-[10px]">
                      In Use ({media.reference_count} {media.reference_count === 1 ? "page" : "pages"})
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-emerald-700 border-emerald-300 bg-emerald-50 text-[10px]">
                      Unused (Safe to delete)
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {(media.reference_count ?? 0) > 0 && (
              <div className="rounded-md border border-amber-200 bg-amber-50/80 p-2.5 text-[11px] text-amber-800 leading-relaxed">
                <strong>Protected Asset:</strong> This asset is currently attached to one or more pages. To delete it permanently from the library, you must first detach/remove it from those pages.
              </div>
            )}

            {/* Direct URL Box */}
            <div className="pt-1">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Storage Public URL
              </span>
              <div className="flex items-center gap-2 mt-1">
                <input
                  readOnly
                  value={media.url}
                  className="flex-1 rounded border bg-muted/50 px-2 py-1 text-xs font-mono text-muted-foreground truncate select-all"
                />
                <Button size="xs" variant="outline" onClick={handleCopyUrl} className="shrink-0 gap-1">
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-between border-t pt-4">
            {(media.reference_count ?? 0) > 0 ? (
              <Button
                variant="destructive"
                size="xs"
                disabled
                className="opacity-50 cursor-not-allowed gap-1.5"
                title="Cannot delete while attached to pages. Detach from referencing pages first."
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>In Use (Cannot Delete)</span>
              </Button>
            ) : (
              <Button
                variant="destructive"
                size="xs"
                onClick={() => {
                  onDelete(media);
                  onClose();
                }}
                className="gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Asset</span>
              </Button>
            )}
            <Button variant="outline" size="xs" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
