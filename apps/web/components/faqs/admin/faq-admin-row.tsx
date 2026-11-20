"use client";

import { ArrowDown, ArrowUp, GripVertical, Pencil, Trash2 } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FaqAdmin, FaqRow } from "./types";

/** Mouse dragging within one group; its state lives in FaqAdminGroup. */
export interface RowDrag {
  draggingId: string | null;
  overId: string | null;
  start: (faqId: string) => void;
  over: (faqId: string) => void;
  drop: (faqId: string) => void;
  end: () => void;
}

export interface FaqRowActions {
  canReorder: boolean;
  reordering: boolean; // a new order is being saved
  publishingId: string | null;
  onMove: (row: FaqRow, toIndex: number) => void;
  onEdit: (faq: FaqAdmin) => void;
  onPublish: (faq: FaqAdmin) => void;
  onDelete: (row: FaqRow) => void;
}

interface FaqAdminRowProps extends FaqRowActions {
  row: FaqRow;
  index: number;
  groupSize: number;
  drag: RowDrag;
}

export function FaqAdminRow({ row, index, groupSize, drag, ...actions }: FaqAdminRowProps) {
  const { canReorder, reordering, publishingId, onMove, onEdit, onPublish, onDelete } = actions;
  const { faq } = row;
  const isDragging = drag.draggingId === faq.id;
  const isDropTarget = drag.overId === faq.id && drag.draggingId !== null && !isDragging;

  return (
    <tr
      // Accept a drop only while a row of this same group is being dragged
      onDragOver={
        drag.draggingId
          ? (e) => {
              e.preventDefault(); // tells the browser a drop is allowed here
              drag.over(faq.id);
            }
          : undefined
      }
      onDrop={drag.draggingId ? () => drag.drop(faq.id) : undefined}
      className={cn(
        "align-top bg-card hover:bg-muted/30",
        isDragging && "opacity-50",
        isDropTarget && "outline outline-2 -outline-offset-2 outline-rose/50"
      )}
    >
      {/* Mouse only: this column is hidden on touch screens and from screen readers; ↑ ↓ do the same job */}
      <td className="px-2 py-2 [@media(pointer:coarse)]:hidden">
        {canReorder && (
          <span
              draggable={!reordering}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", faq.id); // Firefox won't start a drag without data
                const row = e.currentTarget.closest("tr");
                if (row) e.dataTransfer.setDragImage(row, 20, 20); // show the whole row while dragging
                drag.start(faq.id);
              }}
              onDragEnd={drag.end}
              aria-hidden="true"
              title="Drag to reorder"
              className="flex h-9 w-9 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" />
            </span>
        )}
      </td>
      <td className="min-w-64 max-w-md px-4 py-3">
        <p className="font-semibold text-foreground">{faq.question}</p>
        <p className="mt-0.5 line-clamp-1 text-muted-foreground">{faq.answer}</p>
      </td>
      {/* Its place in this group, from 1 (the stored order can have gaps after deletes; the website sorts by it) */}
      <td className="px-4 py-3">{index + 1}</td>
      <td className="px-4 py-3">
        <BlogStatusBadge status={faq.status} />
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-1">
          {faq.status === "draft" && (
            <Button size="sm" className="h-9" onClick={() => onPublish(faq)} disabled={publishingId === faq.id}>
              {publishingId === faq.id ? "Publishing..." : "Publish"}
            </Button>
          )}
          {canReorder && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onMove(row, index - 1)}
                disabled={index === 0 || reordering}
                aria-label={`Move up: ${faq.question}`}
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onMove(row, index + 1)}
                disabled={index === groupSize - 1 || reordering}
                aria-label={`Move down: ${faq.question}`}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" onClick={() => onEdit(faq)} aria-label={`Edit: ${faq.question}`}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(row)}
            aria-label={`Delete: ${faq.question}`}
            className="text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
