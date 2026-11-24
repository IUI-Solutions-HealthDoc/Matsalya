"use client";

import { useState } from "react";
import { FaqAdminRow, type FaqRowActions, type RowDrag } from "./faq-admin-row";
import type { FaqGroup } from "./types";

const COLUMNS = 5;

/** One group's rows under a "Shown on" heading (plus "· category" on the FAQs page). FAQs move only within their group. */
export function FaqAdminGroup({ group, ...actions }: { group: FaqGroup } & FaqRowActions) {
  // Each group tracks its own drag, so rows of other groups never accept the drop
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  function end() {
    setDraggingId(null);
    setOverId(null);
  }

  const drag: RowDrag = {
    draggingId,
    overId,
    start: setDraggingId,
    over: setOverId,
    drop: (targetId) => {
      const dragged = group.rows.find((r) => r.faq.id === draggingId);
      if (dragged && draggingId !== targetId) {
        actions.onMove(dragged, group.rows.findIndex((r) => r.faq.id === targetId));
      }
      end();
    },
    end,
  };

  return (
    <tbody className="divide-y divide-border border-t border-border">
      <tr className="bg-muted/30">
        <th colSpan={COLUMNS} scope="colgroup" className="px-4 py-2 text-left font-semibold text-foreground">
          {group.shownOn}
          {group.category && <span className="font-normal text-muted-foreground"> · {group.category}</span>}
        </th>
      </tr>
      {group.rows.map((row, index) => (
        <FaqAdminRow
          key={row.faq.id}
          row={row}
          index={index}
          groupSize={group.rows.length}
          drag={drag}
          {...actions}
        />
      ))}
    </tbody>
  );
}
