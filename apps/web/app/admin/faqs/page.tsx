"use client";

import { Plus } from "lucide-react";
import { FaqAdminFilters } from "@/components/faqs/admin/faq-admin-filters";
import { FaqAdminTable } from "@/components/faqs/admin/faq-admin-table";
import { FaqDeleteDialog } from "@/components/faqs/admin/faq-delete-dialog";
import { FaqEditorModal } from "@/components/faqs/admin/faq-editor-modal";
import { useFaqAdmin } from "@/components/faqs/admin/use-faq-admin";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export default function AdminFaqsPage() {
  const admin = useFaqAdmin();
  const { deleting } = admin.remove;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">FAQs</h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Questions shown on the FAQs page and on treatment pages. Changes are saved and appear on the website straight away.
          </p>
        </div>
        <Button onClick={() => admin.setEditing("new")} className="gap-1.5 self-start px-4 sm:self-auto">
          <Plus className="h-4 w-4" />
          Add FAQ
        </Button>
      </div>

      <FaqAdminFilters
        status={admin.status}
        onStatusChange={admin.setStatus}
        shownOn={admin.shownOn}
        onShownOnChange={admin.setShownOn}
        treatments={admin.treatments}
      />

      {admin.loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <span>{admin.loadError}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={admin.load}>
            Try again
          </Button>
        </div>
      )}

      {!admin.canReorder && (
        <p className="text-xs text-muted-foreground">Choose &ldquo;All&rdquo; to reorder FAQs.</p>
      )}
      <p aria-live="polite" className="sr-only">
        {admin.announcement}
      </p>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <FaqAdminTable
          groups={admin.groups}
          loading={admin.loading}
          hasFilters={admin.status !== "all" || admin.shownOn !== "all"}
          canReorder={admin.canReorder}
          reordering={admin.reordering}
          publishingId={admin.publishingId}
          onMove={admin.move}
          onEdit={admin.setEditing}
          onPublish={admin.publish}
          onDelete={admin.remove.setDeleting}
        />
      </div>
      {admin.total > admin.loadedCount && (
        <p className="text-xs text-muted-foreground">
          Showing the first {admin.loadedCount} of {admin.total} FAQs.
        </p>
      )}

      {/* key gives each FAQ a fresh form, so the fields never show the previous FAQ's values */}
      {admin.editing && (
        <FaqEditorModal
          key={admin.editing === "new" ? "new" : admin.editing.id}
          faq={admin.editing === "new" ? null : admin.editing}
          categories={admin.categories}
          treatments={admin.treatments}
          onClose={() => admin.setEditing(null)}
          onSaved={admin.saved}
        />
      )}

      {/* On several pages: choose which to remove it from. On one page: a plain delete. */}
      {deleting && deleting.faq.placements.length > 1 ? (
        <FaqDeleteDialog
          key={deleting.faq.id + deleting.page}
          row={deleting}
          treatments={admin.treatments}
          busy={admin.remove.busy}
          onRemove={admin.remove.removeFromPages}
          onDeleteEverywhere={admin.remove.deleteEverywhere}
          onClose={() => admin.remove.setDeleting(null)}
        />
      ) : (
        <ConfirmDialog
          isOpen={deleting !== null}
          onClose={() => admin.remove.setDeleting(null)}
          onConfirm={admin.remove.deleteEverywhere}
          title="Delete this FAQ?"
          description={`"${deleting?.faq.question ?? ""}" will be removed from the website straight away.`}
          isLoading={admin.remove.busy}
        />
      )}
    </div>
  );
}
