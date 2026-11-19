"use client";

import { ReviewAdminCard } from "@/components/reviews/admin/review-admin-card";
import { ReviewEditModal } from "@/components/reviews/admin/review-edit-modal";
import { useReviewAdmin, type ReviewTab } from "@/components/reviews/admin/use-review-admin";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";

const EMPTY: Record<ReviewTab, string> = {
  pending: "No new reviews waiting. Reviews patients send from the website appear here.",
  published: "No published reviews yet. Publish one from the Pending tab.",
};

export default function AdminReviewsPage() {
  const admin = useReviewAdmin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Reviews</h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Patients&rsquo; reviews from the website. Nothing appears until you publish it. The Homepage shows the
          newest 6 and the About page the newest 10.
        </p>
      </div>

      <Tabs
        tabs={[
          { id: "pending", label: "Pending", count: admin.count("pending") },
          { id: "published", label: "Published", count: admin.count("published") },
        ]}
        activeTab={admin.tab}
        onChange={admin.setTab}
      />

      {admin.loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <span>{admin.loadError}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={admin.load}>
            Try again
          </Button>
        </div>
      )}

      {admin.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : admin.shown.length === 0 ? (
        <EmptyState title="Nothing here" description={EMPTY[admin.tab]} />
      ) : (
        <div className="space-y-3">
          {admin.shown.map((review) => (
            <ReviewAdminCard
              key={review.id}
              review={review}
              busy={admin.busyId === review.id}
              onPages={(changes) => admin.update(review, changes, "Pages saved")}
              onPublish={() => admin.publish(review)}
              onUnpublish={() => admin.unpublish(review)}
              onEdit={() => admin.setEditing(review)}
              onDelete={() => admin.setDeleting(review)}
            />
          ))}
        </div>
      )}

      {admin.editing && (
        <ReviewEditModal
          key={admin.editing.id}
          review={admin.editing}
          saving={admin.busyId === admin.editing.id}
          onClose={() => admin.setEditing(null)}
          onSave={admin.saveEdit}
        />
      )}

      <ConfirmDialog
        isOpen={admin.deleting !== null}
        onClose={() => admin.setDeleting(null)}
        onConfirm={admin.remove}
        title="Delete this review?"
        description={
          admin.deleting?.status === "published"
            ? "It will be removed from the website straight away. This can't be undone."
            : "This can't be undone."
        }
        isLoading={admin.busyId === admin.deleting?.id}
      />
    </div>
  );
}
