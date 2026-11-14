"use client";

import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { StoryAdminListItem } from "./types";

interface StoryAdminRowProps {
  story: StoryAdminListItem;
  onDelete: (story: StoryAdminListItem) => void;
}

export function StoryAdminRow({ story, onDelete }: StoryAdminRowProps) {
  const editHref = `/admin/stories/${story.id}`;
  const updated = new Date(story.updated_at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });

  return (
    <tr className="align-top bg-card hover:bg-muted/30">
      <td className="min-w-56 max-w-md px-4 py-3">
        <Link href={editHref} className="font-semibold text-foreground hover:text-rose">
          {story.title}
        </Link>
        {story.patient_names && (
          <p className="mt-0.5 text-muted-foreground">{story.patient_names}</p>
        )}
      </td>
      <td className="px-4 py-3">
        <BlogStatusBadge status={story.status} />
        {story.has_pending_changes && (
          <p className="mt-1 whitespace-nowrap text-[11px] text-amber-700">Unpublished changes</p>
        )}
      </td>
      <td className="px-4 py-3">
        {story.consent_obtained ? (
          <Badge variant="success" className="text-[11px] font-medium">Recorded</Badge>
        ) : (
          <Badge variant="destructive" className="text-[11px] font-medium">Missing</Badge>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{updated}</td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-1">
          <Link
            href={editHref}
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            aria-label={`Edit: ${story.title}`}
          >
            <Pencil className="h-4 w-4" />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(story)}
            aria-label={`Delete: ${story.title}`}
            className="text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
