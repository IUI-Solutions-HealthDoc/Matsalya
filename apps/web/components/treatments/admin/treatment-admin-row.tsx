"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Trash2 } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TreatmentAdminListItem } from "./treatment-form";

/** The drag state of one section: which row is being dragged and which it would drop on. */
export interface RowDrag {
  dragging: number | null;
  over: number | null;
  start: (index: number) => void;
  hover: (index: number) => void;
  drop: (index: number) => void;
  end: () => void;
}

interface TreatmentAdminRowProps {
  treatment: TreatmentAdminListItem;
  index: number;
  sectionSize: number;
  busy: boolean;
  drag: RowDrag;
  onMove: (index: number, to: number) => void;
  onDelete: (treatment: TreatmentAdminListItem) => void;
}

/** One treatment in its section. ↑ ↓ and dragging stay within the section. */
export function TreatmentAdminRow({ treatment: t, index: i, sectionSize, busy, drag, onMove, onDelete }: TreatmentAdminRowProps) {
  return (
    <tr
      // Accept a drop only while a row of this section is being dragged
      onDragOver={drag.dragging === null ? undefined : (e) => (e.preventDefault(), drag.hover(i))}
      onDrop={drag.dragging === null ? undefined : () => drag.drop(i)}
      className={cn(
        "align-middle bg-card hover:bg-muted/30",
        drag.dragging === i && "opacity-50",
        drag.over === i && drag.dragging !== i && "outline outline-2 -outline-offset-2 outline-rose/50"
      )}
    >
      {/* Mouse only: hidden on touch screens and from screen readers; ↑ ↓ do the same job */}
      <td className="px-2 py-3 [@media(pointer:coarse)]:hidden">
        <span
          draggable={!busy}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", t.id); // Firefox won't start a drag without data
            const row = e.currentTarget.closest("tr");
            if (row) e.dataTransfer.setDragImage(row, 20, 20); // show the whole row while dragging
            drag.start(i);
          }}
          onDragEnd={drag.end}
          aria-hidden="true"
          title="Drag to reorder within this group"
          className="flex h-9 w-9 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </span>
      </td>
      <td className="w-16 px-2 py-3 text-center font-mono text-muted-foreground">{i + 1}</td>
      <td className="min-w-56 px-4 py-3">
        <Link href={`/admin/treatments/${t.id}`} className="font-semibold text-foreground hover:text-rose">
          {t.title}
        </Link>
        <p className="mt-0.5 font-mono text-muted-foreground">/treatments/{t.slug}</p>
      </td>
      <td className="px-4 py-3">
        <BlogStatusBadge status={t.status} />
        {t.has_pending_changes && <p className="mt-1 whitespace-nowrap text-[11px] text-amber-700">Unpublished changes</p>}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        {new Date(t.updated_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => onMove(i, i - 1)} disabled={i === 0 || busy} aria-label={`Move up: ${t.title}`}>
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => onMove(i, i + 1)} disabled={i === sectionSize - 1 || busy} aria-label={`Move down: ${t.title}`}>
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Link href={`/admin/treatments/${t.id}`} className={cn(buttonVariants({ variant: "ghost", size: "icon" }))} aria-label={`Edit: ${t.title}`}>
            <Pencil className="h-4 w-4" />
          </Link>
          <Button variant="ghost" size="icon" onClick={() => onDelete(t)} disabled={busy} aria-label={`Delete: ${t.title}`} className="text-destructive">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
