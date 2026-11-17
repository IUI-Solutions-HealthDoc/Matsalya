"use client";

import Link from "next/link";
import { Pencil, Stethoscope } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { TreatmentAdminListItem } from "./treatment-form";

/** All treatments in their hub order. Reorder and delete are added in the next step (PR B). */
export function TreatmentAdminTable({ treatments, loading }: { treatments: TreatmentAdminListItem[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (treatments.length === 0) {
    return <EmptyState icon={<Stethoscope className="h-6 w-6" />} title="No treatments yet" description="Click 'New treatment' to add the first one." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 font-semibold uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Treatment</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Last saved</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {treatments.map((t) => (
            <tr key={t.id} className="align-top hover:bg-muted/30">
              <td className="min-w-56 px-4 py-3">
                <Link href={`/admin/treatments/${t.id}`} className="font-semibold text-foreground hover:text-rose">
                  {t.title}
                </Link>
                <p className="mt-0.5 font-mono text-muted-foreground">/treatments/{t.slug}</p>
              </td>
              <td className="px-4 py-3">
                <BlogStatusBadge status={t.status} />
                {t.has_pending_changes && <p className="mt-1 whitespace-nowrap text-[11px] text-amber-700">Unpublished changes</p>}
              </td>
              <td className="whitespace-nowrap px-4 py-3">
                {new Date(t.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </td>
              <td className="px-4 py-3 text-right">
                <Link href={`/admin/treatments/${t.id}`} className={cn(buttonVariants({ variant: "ghost", size: "icon" }))} aria-label={`Edit: ${t.title}`}>
                  <Pencil className="h-4 w-4" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
