"use client";

import { useCallback, useEffect, useState } from "react";
import type { components } from "@packages/api-client";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";

export type StatAdmin = components["schemas"]["SiteStatAdmin"];

const LIVE_NOTE = "Changes are saved and appear on the website straight away.";

/** Loads the stats and runs publish, reorder and delete. The API refreshes the homepage after each. */
export function useStatsAdmin() {
  const { toast } = useToast();
  const [stats, setStats] = useState<StatAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<StatAdmin | "new" | null>(null);
  const [deleting, setDeleting] = useState<StatAdmin | null>(null);
  const [busy, setBusy] = useState(false); // publish, reorder or delete in progress

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error, response } = await client.GET("/api/v1/stats/all");
      setLoadError(data ? null : apiErrorMessage(error, "Could not load stats.", response));
      setStats(data?.data ?? []);
    } catch {
      setLoadError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upsert = (stat: StatAdmin) =>
    setStats((prev) =>
      prev.some((s) => s.id === stat.id) ? prev.map((s) => (s.id === stat.id ? stat : s)) : [...prev, stat]
    );

  /** Runs one action; on failure shows its message and, if given, restores the list. */
  async function run(action: () => Promise<string>, failTitle: string, before?: StatAdmin[]) {
    setBusy(true);
    try {
      toast({ title: await action(), description: LIVE_NOTE, variant: "success" });
    } catch (e) {
      if (before) setStats(before);
      toast({ title: failTitle, description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  const publish = (stat: StatAdmin) =>
    run(async () => {
      const { data, error, response } = await client.POST("/api/v1/stats/{stat_id}/publish", {
        params: { path: { stat_id: stat.id } },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
      upsert(data.data);
      return "Stat published";
    }, "Could not publish");

  const move = (index: number, to: number) => {
    const ids = stats.map((s) => s.id);
    ids.splice(to, 0, ...ids.splice(index, 1)); // take it out, put it in its new place
    const before = stats;
    setStats(ids.map((id, i) => ({ ...stats.find((s) => s.id === id)!, order: i }))); // show it straight away
    return run(async () => {
      const { data, error, response } = await client.POST("/api/v1/stats/reorder", { body: { ids } });
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
      return "Order saved";
    }, "Could not save the new order", before);
  };

  const confirmDelete = () =>
    run(async () => {
      const stat = deleting!;
      const { response, error } = await client.DELETE("/api/v1/stats/{stat_id}", {
        params: { path: { stat_id: stat.id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Please try again.", response));
      setStats((prev) => prev.filter((s) => s.id !== stat.id));
      setDeleting(null);
      return "Stat deleted";
    }, "Could not delete");

  function saved(stat: StatAdmin) {
    upsert(stat);
    setEditing(null);
    toast({ title: "Stat saved", description: stat.status === "published" ? LIVE_NOTE : undefined, variant: "success" });
  }

  return { stats, loading, loadError, load, editing, setEditing, saved, publish, move, busy, deleting, setDeleting, confirmDelete };
}
