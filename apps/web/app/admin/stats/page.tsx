"use client";

import { Plus } from "lucide-react";
import { StatEditorModal } from "@/components/stats/admin/stat-editor-modal";
import { StatsAdminTable } from "@/components/stats/admin/stats-admin-table";
import { useStatsAdmin } from "@/components/stats/admin/use-stats-admin";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export default function AdminStatsPage() {
  const admin = useStatsAdmin();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Site Stats</h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Verified numbers shown on the homepage. Changes are saved and appear on the website straight away.
          </p>
        </div>
        <Button onClick={() => admin.setEditing("new")} className="gap-1.5 self-start px-4 sm:self-auto">
          <Plus className="h-4 w-4" />
          Add stat
        </Button>
      </div>

      {admin.loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <span>{admin.loadError}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={admin.load}>
            Try again
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <StatsAdminTable
          stats={admin.stats}
          loading={admin.loading}
          busy={admin.busy}
          onMove={admin.move}
          onPublish={admin.publish}
          onEdit={admin.setEditing}
          onDelete={admin.setDeleting}
        />
      </div>

      {/* key gives each stat a fresh form */}
      {admin.editing && (
        <StatEditorModal
          key={admin.editing === "new" ? "new" : admin.editing.id}
          stat={admin.editing === "new" ? null : admin.editing}
          onClose={() => admin.setEditing(null)}
          onSaved={admin.saved}
        />
      )}

      <ConfirmDialog
        isOpen={admin.deleting !== null}
        onClose={() => admin.setDeleting(null)}
        onConfirm={admin.confirmDelete}
        title="Delete this stat?"
        description={`"${admin.deleting?.label ?? ""}" will be removed from the website straight away.`}
        isLoading={admin.busy}
      />
    </div>
  );
}
