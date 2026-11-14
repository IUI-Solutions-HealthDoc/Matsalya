"use client";

import { useState } from "react";
import { FaqAdminRow, type FaqRowActions, type RowDrag } from "./faq-admin-row";
import type { FaqGroup } from "./types";

const COLUMNS = 5;

/** One group's rows under a "Shown on · category" heading. FAQs move only within their group. */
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
      if (draggingId && draggingId !== targetId) {
        actions.onMove(draggingId, group.faqs.findIndex((f) => f.id === targetId));
      }
      end();
    },
    end,
  };

  return (
    <tbody className="divide-y divide-border border-t border-border">
      <tr className="bg-muted/30">
        <th colSpan={COLUMNS} scope="colgroup" className="px-4 py-2 text-left font-semibold text-foreground">
          {group.shownOn} <span className="font-normal text-muted-foreground">· {group.category}</span>
        </th>
      </tr>
      {group.faqs.map((faq, index) => (
        <FaqAdminRow
          key={faq.id}
          faq={faq}
          index={index}
          groupSize={group.faqs.length}
          drag={drag}
          {...actions}
        />
      ))}
    </tbody>
  );
}
