"use client";

import { HelpCircle } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { FaqAdminGroup } from "./faq-admin-group";
import type { FaqRowActions } from "./faq-admin-row";
import type { FaqGroup } from "./types";

interface FaqAdminTableProps extends FaqRowActions {
  groups: FaqGroup[];
  loading: boolean;
  hasFilters: boolean;
}

export function FaqAdminTable({ groups, loading, hasFilters, ...actions }: FaqAdminTableProps) {
  if (loading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={<HelpCircle className="h-6 w-6" />}
        title="No FAQs found"
        description={hasFilters ? "Try changing the filters." : "Click 'Add FAQ' to write the first one."}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 font-semibold uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="w-0 px-2 py-3 [@media(pointer:coarse)]:hidden">
              <span className="sr-only">Drag to reorder</span>
            </th>
            <th className="px-4 py-3">Question</th>
            <th className="px-4 py-3">Order</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        {/* One <tbody> per group (a table may have several); its heading shows Shown on · category */}
        {groups.map((group) => (
          <FaqAdminGroup key={group.key} group={group} {...actions} />
        ))}
      </table>
    </div>
  );
}
