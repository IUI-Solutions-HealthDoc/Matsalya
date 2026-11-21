"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { TreatmentAdminTable } from "@/components/treatments/admin/treatment-admin-table";
import { useTreatmentList } from "@/components/treatments/admin/use-treatment-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";

export default function AdminTreatmentsPage() {
  const list = useTreatmentList();
  const deletingLive = list.deleting?.status === "published";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Treatments</h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Treatment pages on the website, by group and in the order they appear there. To move a treatment
            to another group, change its Group when editing it. Edits to a live treatment stay a draft until
            you publish them.
          </p>
        </div>
        <Link href="/admin/treatments/new" className={cn(buttonVariants(), "gap-1.5 self-start px-4 sm:self-auto")}>
          <Plus className="h-4 w-4" />
          New treatment
        </Link>
      </div>

      {list.loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <span>{list.loadError}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={list.load}>
            Try again
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <TreatmentAdminTable
          sections={list.sections}
          loading={list.loading}
          busy={list.busy}
          onMove={list.move}
          onDelete={list.setDeleting}
        />
      </div>

      <ConfirmDialog
        isOpen={list.deleting !== null}
        onClose={() => list.setDeleting(null)}
        onConfirm={list.confirmDelete}
        title="Delete this treatment?"
        description={
          deletingLive
            ? `"${list.deleting?.title ?? ""}" will be removed from the website straight away.`
            : `"${list.deleting?.title ?? ""}" will be deleted.`
        }
        isLoading={list.busy}
      />
    </div>
  );
}
