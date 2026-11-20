"use client";

import { useState } from "react";
import { Stethoscope } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { TreatmentAdminListItem } from "./treatment-form";
import { TreatmentAdminRow, type RowDrag } from "./treatment-admin-row";
import type { TreatmentSection } from "./treatment-sections";

const COLUMNS = 6;

interface TreatmentAdminTableProps {
  sections: TreatmentSection[];
  loading: boolean;
  busy: boolean;
  onMove: (sectionKey: string, index: number, to: number) => void;
  onDelete: (treatment: TreatmentAdminListItem) => void;
}

/**
 * Treatments in sections by group, each in its order on the Treatments page. Mouse users can drag
 * the ⋮⋮ handle within a section; everyone has ↑ ↓. To move a treatment to another group, change
 * its Group in the editor.
 */
export function TreatmentAdminTable({ sections, loading, busy, onMove, onDelete }: TreatmentAdminTableProps) {
  // The row being dragged and the row it would drop on, within one section
  const [drag, setDrag] = useState<{ section: string; from: number; over: number | null } | null>(null);

  if (loading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (sections.length === 0) {
    return <EmptyState icon={<Stethoscope className="h-6 w-6" />} title="No treatments yet" description="Click 'New treatment' to add the first one." />;
  }

  const dragFor = (section: TreatmentSection): RowDrag => {
    const mine = drag !== null && drag.section === section.key;
    return {
      dragging: mine ? drag.from : null,
      over: mine ? drag.over : null,
      start: (i) => setDrag({ section: section.key, from: i, over: null }),
      hover: (i) => {
        if (mine) setDrag({ ...drag, over: i });
      },
      drop: (i) => {
        if (mine && drag.from !== i) onMove(section.key, drag.from, i);
        setDrag(null);
      },
      end: () => setDrag(null),
    };
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 font-semibold uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="w-0 px-2 py-3 [@media(pointer:coarse)]:hidden">
              <span className="sr-only">Drag to reorder</span>
            </th>
            <th className="w-16 px-2 py-3 text-center">Order</th>
            <th className="px-4 py-3">Treatment</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Last saved</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        {sections.map((section) => (
          <tbody key={section.key} className="divide-y divide-border border-t border-border">
            <tr className="bg-muted/30">
              <th colSpan={COLUMNS} scope="colgroup" className="px-4 py-2 text-left font-semibold text-foreground">
                {section.label} <span className="font-normal text-muted-foreground">· {section.rows.length}</span>
              </th>
            </tr>
            {section.rows.map((t, i) => (
              <TreatmentAdminRow
                key={t.id}
                treatment={t}
                index={i}
                sectionSize={section.rows.length}
                busy={busy}
                drag={dragFor(section)}
                onMove={(from, to) => onMove(section.key, from, to)}
                onDelete={onDelete}
              />
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
