"use client";

import { PageAdminTable } from "@/components/pages/admin/page-admin-table";
import { usePageList } from "@/components/pages/admin/use-page-list";
import { Button } from "@/components/ui/button";

export default function AdminPagesPage() {
  const list = usePageList();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Pages</h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          The website&apos;s fixed pages. Edits stay hidden until you publish them. Publishing the
          Privacy Policy or Terms saves a new numbered version.
        </p>
      </div>

      {list.loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <span>{list.loadError}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={list.load}>
            Try again
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <PageAdminTable pages={list.pages} loading={list.loading} />
      </div>
    </div>
  );
}
