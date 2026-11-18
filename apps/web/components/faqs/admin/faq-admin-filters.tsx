"use client";

import { Button } from "@/components/ui/button";
import type { StatusFilter } from "./use-faq-admin";
import { NAMED_PAGES, shownOnLabel, type TreatmentOption } from "./types";

const STATUS_FILTERS: { label: string; value: StatusFilter }[] = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "draft" },
];

interface FaqAdminFiltersProps {
  status: StatusFilter;
  onStatusChange: (status: StatusFilter) => void;
  shownOn: string;
  onShownOnChange: (shownOn: string) => void;
  treatments: TreatmentOption[];
}

export function FaqAdminFilters(props: FaqAdminFiltersProps) {
  const { status, onStatusChange, shownOn, onShownOnChange, treatments } = props;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUS_FILTERS.map((f) => (
          <Button
            key={f.value}
            variant={status === f.value ? "primary" : "outline"}
            size="sm"
            onClick={() => onStatusChange(f.value)}
            aria-pressed={status === f.value}
            className="h-9 rounded-full"
          >
            {f.label}
          </Button>
        ))}
      </div>
      <select
        value={shownOn}
        onChange={(e) => onShownOnChange(e.target.value)}
        aria-label="Shown on"
        className="h-9 w-full min-w-0 rounded-full border border-border bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-rose/20 sm:w-auto"
      >
        <option value="all">Shown on: anywhere</option>
        {NAMED_PAGES.map((page) => (
          <option key={page} value={page}>
            {shownOnLabel(page, treatments)}
          </option>
        ))}
        {treatments.map((t) => (
          <option key={t.id} value={t.id}>
            {t.title}
          </option>
        ))}
      </select>
    </div>
  );
}
