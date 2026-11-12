"use client";

import React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { MediaField } from "@/components/media/media-field";
import type { MediaItem } from "@/components/media/media-types";

interface BrandingSettingsCardProps {
  logoMedia: MediaItem | null;
  setLogoMedia: (media: MediaItem | null) => void;
  faviconMedia: MediaItem | null;
  setFaviconMedia: (media: MediaItem | null) => void;
}

export function BrandingSettingsCard({
  logoMedia,
  setLogoMedia,
  faviconMedia,
  setFaviconMedia,
}: BrandingSettingsCardProps) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Branding & Visual Identity</CardTitle>
        <CardDescription>
          Primary hospital logo displayed in headers and footers, and favicon icon for browser tabs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
          <div className="rounded-lg border bg-muted/20 p-4 min-w-0">
            <MediaField
              label="Hospital Logo"
              description="Recommended PNG or SVG with transparent background (min 400x120px)."
              value={logoMedia}
              onChange={setLogoMedia}
              allowedKind="image"
            />
          </div>

          <div className="rounded-lg border bg-muted/20 p-4 min-w-0">
            <MediaField
              label="Browser Favicon / App Icon"
              description="Square icon for browser tabs and mobile bookmarking (PNG, ICO, or WebP min 64x64px)."
              value={faviconMedia}
              onChange={setFaviconMedia}
              allowedKind="image"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
