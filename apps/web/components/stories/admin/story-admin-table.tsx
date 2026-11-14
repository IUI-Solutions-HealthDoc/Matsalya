"use client";

import { Heart } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StoryAdminRow } from "./story-admin-row";
import type { StoryAdminListItem } from "./types";

interface StoryAdminTableProps {
  stories: StoryAdminListItem[];
  loading: boolean;
  onDelete: (story: StoryAdminListItem) => void;
}

export function StoryAdminTable({ stories, loading, onDelete }: StoryAdminTableProps) {
  if (loading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (stories.length === 0) {
    return (
      <EmptyState
        icon={<Heart className="h-6 w-6" />}
        title="No stories yet"
        description="Click 'New story' to write the first one."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 font-semibold uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Consent</th>
            <th className="px-4 py-3">Updated</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {stories.map((story) => (
            <StoryAdminRow key={story.id} story={story} onDelete={onDelete} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
