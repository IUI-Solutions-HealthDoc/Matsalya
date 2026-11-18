"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { FaqPagePicker } from "./faq-page-picker";
import { pageOf, type FaqRow, type Page, type TreatmentOption } from "./types";

interface FaqDeleteDialogProps {
  row: FaqRow; // the FAQ, and the page whose 🗑 was clicked
  treatments: TreatmentOption[];
  busy: boolean;
  onRemove: (pages: Page[]) => void;
  onDeleteEverywhere: () => void;
  onClose: () => void;
}

/** For an FAQ on several pages: remove it from the ticked pages, or (all ticked) delete it. */
export function FaqDeleteDialog({ row, treatments, busy, onRemove, onDeleteEverywhere, onClose }: FaqDeleteDialogProps) {
  const pages = row.faq.placements.map(pageOf);
  const [remove, setRemove] = useState<Page[]>([row.page]); // the clicked page is ticked to start
  const everywhere = remove.length === pages.length; // an FAQ needs a page, so this means delete
  const count = `${remove.length} page${remove.length === 1 ? "" : "s"}`;

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="md"
      title="Remove this FAQ from…"
      description={`"${row.faq.question}"`}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          {everywhere ? (
            <Button variant="destructive" onClick={onDeleteEverywhere} disabled={busy}>
              {busy ? "Deleting..." : `Delete from all ${count}`}
            </Button>
          ) : (
            <Button onClick={() => onRemove(remove)} disabled={busy || remove.length === 0}>
              {busy ? "Removing..." : `Remove from ${count}`}
            </Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
        </div>
      }
    >
      <div className="space-y-3 text-sm">
        <FaqPagePicker
          label="Pages"
          options={pages}
          value={remove}
          onChange={setRemove}
          treatments={treatments}
          note={(page) => (page === row.page ? "this page" : undefined)}
        />
        {everywhere && <p className="text-xs font-semibold text-destructive">This deletes the FAQ.</p>}
      </div>
    </Modal>
  );
}
