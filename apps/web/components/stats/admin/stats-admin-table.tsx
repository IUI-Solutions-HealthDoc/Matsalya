"use client";

import { AlertTriangle, ArrowDown, ArrowUp, BarChart3, Pencil, Trash2 } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { StatAdmin } from "./use-stats-admin";

interface StatsAdminTableProps {
  stats: StatAdmin[];
  loading: boolean;
  busy: boolean;
  onMove: (index: number, to: number) => void;
  onPublish: (stat: StatAdmin) => void;
  onEdit: (stat: StatAdmin) => void;
  onDelete: (stat: StatAdmin) => void;
}

const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function StatsAdminTable({ stats, loading, busy, onMove, onPublish, onEdit, onDelete }: StatsAdminTableProps) {
  if (loading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (stats.length === 0) {
    return <EmptyState icon={<BarChart3 className="h-6 w-6" />} title="No stats yet" description="Click 'Add stat' to add the first one." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 font-semibold uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Stat</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Last verified</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {stats.map((stat, i) => (
            <tr key={stat.id} className="align-top hover:bg-muted/30">
              <td className="min-w-56 px-4 py-3">
                <p className="font-mono text-lg font-bold text-rose">{stat.value}</p>
                <p className="font-semibold text-foreground">{stat.label}</p>
                {stat.note && <p className="text-muted-foreground">{stat.note}</p>}
                {stat.key && <p className="mt-1 font-mono text-[11px] text-muted-foreground">key: {stat.key}</p>}
                {!stat.last_verified_at && (
                  <p className="mt-1.5 flex items-center gap-1 font-semibold text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Not verified yet. Confirm before publishing.
                  </p>
                )}
              </td>
              <td className="px-4 py-3">
                <BlogStatusBadge status={stat.status} />
              </td>
              <td className="whitespace-nowrap px-4 py-3">{stat.last_verified_at ? date(stat.last_verified_at) : "—"}</td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1">
                  {stat.status === "draft" && (
                    <Button size="sm" className="h-9" onClick={() => onPublish(stat)} disabled={busy}>
                      Publish
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" onClick={() => onMove(i, i - 1)} disabled={i === 0 || busy} aria-label={`Move up: ${stat.label}`}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => onMove(i, i + 1)} disabled={i === stats.length - 1 || busy} aria-label={`Move down: ${stat.label}`}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => onEdit(stat)} aria-label={`Edit: ${stat.label}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => onDelete(stat)} aria-label={`Delete: ${stat.label}`} className="text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
