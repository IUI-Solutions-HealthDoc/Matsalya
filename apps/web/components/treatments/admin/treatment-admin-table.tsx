"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Stethoscope, Trash2 } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { TreatmentAdminListItem } from "./treatment-form";

interface TreatmentAdminTableProps {
  treatments: TreatmentAdminListItem[];
  loading: boolean;
  busy: boolean;
  onMove: (index: number, to: number) => void;
  onDelete: (treatment: TreatmentAdminListItem) => void;
}

/** All treatments in their hub order. Mouse users can drag the ⋮⋮ handle; everyone has ↑ ↓. */
export function TreatmentAdminTable({ treatments, loading, busy, onMove, onDelete }: TreatmentAdminTableProps) {
  const [dragging, setDragging] = useState<number | null>(null); // index of the row being dragged
  const [over, setOver] = useState<number | null>(null); // index of the row it would drop on
  const endDrag = () => {
    setDragging(null);
    setOver(null);
  };

  if (loading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (treatments.length === 0) {
    return <EmptyState icon={<Stethoscope className="h-6 w-6" />} title="No treatments yet" description="Click 'New treatment' to add the first one." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 font-semibold uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="w-0 px-2 py-3 [@media(pointer:coarse)]:hidden">
              <span className="sr-only">Drag to reorder</span>
            </th>
            <th className="px-4 py-3">Treatment</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Last saved</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {treatments.map((t, i) => (
            <tr
              key={t.id}
              // Accept a drop only while a row is being dragged
              onDragOver={
                dragging === null
                  ? undefined
                  : (e) => {
                      e.preventDefault(); // tells the browser a drop is allowed here
                      setOver(i);
                    }
              }
              onDrop={
                dragging === null
                  ? undefined
                  : () => {
                      if (dragging !== i) onMove(dragging, i);
                      endDrag();
                    }
              }
              className={cn(
                "align-top bg-card hover:bg-muted/30",
                dragging === i && "opacity-50",
                over === i && dragging !== i && "outline outline-2 -outline-offset-2 outline-rose/50"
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
                    setDragging(i);
                  }}
                  onDragEnd={endDrag}
                  aria-hidden="true"
                  title="Drag to reorder"
                  className="flex h-9 w-9 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing"
                >
                  <GripVertical className="h-4 w-4" />
                </span>
              </td>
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
                  <Button variant="ghost" size="icon" onClick={() => onMove(i, i + 1)} disabled={i === treatments.length - 1 || busy} aria-label={`Move down: ${t.title}`}>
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
          ))}
        </tbody>
      </table>
    </div>
  );
}
