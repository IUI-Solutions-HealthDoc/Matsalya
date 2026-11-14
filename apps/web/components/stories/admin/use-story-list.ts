"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import type { StoryAdminListItem } from "./types";

// The API refreshes the public pages after a publish or delete (app/services/revalidation.py)
export function useStoryList() {
  const { toast } = useToast();
  const [stories, setStories] = useState<StoryAdminListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<StoryAdminListItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await client.GET("/api/v1/stories/admin");
      setLoadError(data ? null : apiErrorMessage(error, "Could not load stories."));
      setStories(data?.data ?? []);
    } catch {
      setLoadError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function confirmDelete() {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      const { response, error } = await client.DELETE("/api/v1/stories/{story_id}", {
        params: { path: { story_id: deleting.id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Please try again."));
      setStories((prev) => prev.filter((s) => s.id !== deleting.id));
      setDeleting(null);
      toast({ title: "Story deleted", variant: "success" });
    } catch (e) {
      toast({ title: "Could not delete", description: (e as Error).message, variant: "destructive" });
    } finally {
      setIsDeleting(false);
    }
  }

  return { stories, loading, loadError, load, deleting, setDeleting, isDeleting, confirmDelete };
}
