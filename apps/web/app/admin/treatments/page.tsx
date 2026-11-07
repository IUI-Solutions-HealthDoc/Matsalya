"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Save, Sparkles, AlertCircle, Info, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MediaField } from "@/components/media/media-field";
import { MediaItem } from "@/components/media/media-types";

export default function AdminTreatmentsPage() {
  const [title, setTitle] = React.useState("IVF (In Vitro Fertilisation)");
  const [slug, setSlug] = React.useState("ivf-treatment");
  const [featuredMedia, setFeaturedMedia] = React.useState<MediaItem | null>(null);
  const [saveStatus, setSaveStatus] = React.useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveStatus("Changes saved successfully to local state!");
    setTimeout(() => setSaveStatus(null), 3000);
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto">
      {/* Top Breadcrumb & Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/admin/treatments" className="hover:text-foreground">
            Treatments
          </Link>
          <span>/</span>
          <span className="font-semibold text-foreground">Edit Treatment</span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/media">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <span>View Media Library</span>
              <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Lifecycle Rules Explanation Card */}
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-xs space-y-2">
        <div className="flex items-center gap-2 font-semibold text-primary text-sm">
          <Info className="h-4 w-4" />
          <span>Local Detach vs. Global Delete Testing Guide</span>
        </div>
        <p className="text-muted-foreground leading-relaxed">
          This form demonstrates the <strong>MediaPicker</strong> and <strong>Local Detach</strong> pattern:
        </p>
        <ul className="list-disc list-inside space-y-1 text-muted-foreground">
          <li>
            <strong>1. Attach Image:</strong> Click <em>&ldquo;Choose or Upload Image&rdquo;</em> below to select an existing hospital asset or upload a new one directly.
          </li>
          <li>
            <strong>2. Local Detach:</strong> Click <em>&ldquo;Detach from Page&rdquo;</em>. Notice it removes the image from this Treatment form only. It <strong>never</strong> deletes the file from S3 or the Media Library.
          </li>
          <li>
            <strong>3. Global Protection:</strong> When an image is actively attached to content in the database, attempting to delete it from <Link href="/admin/media" className="text-primary underline">/admin/media</Link> is blocked with <code>HTTP 409 Conflict</code>.
          </li>
        </ul>
      </div>

      {/* Treatment Form */}
      <form onSubmit={handleSave} className="rounded-lg border bg-card p-6 shadow-sm space-y-6">
        <div className="border-b pb-4">
          <h2 className="text-lg font-bold text-foreground">Treatment Information</h2>
          <p className="text-xs text-muted-foreground">
            Configure clinical details and multimedia for this fertility treatment.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-foreground">
              Treatment Title <span className="text-destructive">*</span>
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. In Vitro Fertilisation (IVF)"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-foreground">
              URL Slug <span className="text-destructive">*</span>
            </label>
            <Input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. ivf-treatment"
              required
            />
          </div>
        </div>

        {/* Featured Image MediaField */}
        <div className="border-t pt-4">
          <MediaField
            label="Featured Cover Image"
            description="The primary image displayed on the treatment card and hero banner across the website."
            value={featuredMedia}
            onChange={setFeaturedMedia}
            allowedKind="image"
          />
        </div>

        {/* Save Banner */}
        {saveStatus && (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{saveStatus}</span>
          </div>
        )}

        {/* Form Footer */}
        <div className="flex items-center justify-end gap-2 border-t pt-4">
          <Button type="submit" size="sm" className="gap-1.5">
            <Save className="h-3.5 w-3.5" />
            <span>Save Treatment Changes</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
