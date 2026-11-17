"use client";

import { useCallback, useEffect, useState } from "react";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import type { PageAdminListItem } from "./types";

// The pages are fixed routes on the website, so this list is only for opening the editor
export function usePageList() {
  const [pages, setPages] = useState<PageAdminListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await client.GET("/api/v1/pages/admin");
      setLoadError(data ? null : apiErrorMessage(error, "Could not load pages."));
      setPages(data?.data ?? []);
    } catch {
      setLoadError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { pages, loading, loadError, load };
}
