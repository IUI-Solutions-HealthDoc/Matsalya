"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { TreatmentAdminTable } from "@/components/treatments/admin/treatment-admin-table";
import type { TreatmentAdminListItem } from "@/components/treatments/admin/treatment-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";

export default function AdminTreatmentsPage() {
  const [treatments, setTreatments] = useState<TreatmentAdminListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error, response } = await client.GET("/api/v1/treatments/admin");
      setLoadError(data ? null : apiErrorMessage(error, "Could not load treatments.", response));
      setTreatments(data?.data ?? []);
    } catch {
      setLoadError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Treatments</h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Treatment pages on the website. Edits to a live treatment stay a draft until you publish them.
          </p>
        </div>
        <Link href="/admin/treatments/new" className={cn(buttonVariants(), "gap-1.5 self-start px-4 sm:self-auto")}>
          <Plus className="h-4 w-4" />
          New treatment
        </Link>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <span>{loadError}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <TreatmentAdminTable treatments={treatments} loading={loading} />
      </div>
    </div>
  );
}
