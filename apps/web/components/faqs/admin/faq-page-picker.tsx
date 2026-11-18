"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { isTreatmentPage, NAMED_PAGES, shownOnLabel, type Page, type TreatmentOption } from "./types";

const SEARCH_FROM = 9; // show the search box from this many treatments

interface FaqPagePickerProps {
  label: string;
  options: Page[]; // the pages to offer: "faqs", "second-opinion" and treatment ids
  value: Page[]; // the ticked pages
  onChange: (value: Page[]) => void;
  treatments: TreatmentOption[];
  note?: (page: Page) => string | undefined; // e.g. "this page"
  error?: string;
  compact?: boolean; // a shorter treatment box (about 4 rows instead of 6)
}

/** Checkboxes for pages: the FAQs and Second Opinion pages on their own, treatments in a box that scrolls and can be searched. */
export function FaqPagePicker(props: FaqPagePickerProps) {
  const { label, options, value, onChange, treatments, note, error, compact } = props;
  const [query, setQuery] = useState("");
  // Pages ticked when the picker opened go first; fixed now, so rows don't jump while ticking
  const [tickedAtStart] = useState(() => new Set(value));
  const name = (page: Page) => shownOnLabel(page, treatments);
  const treatmentPages = options
    .filter(isTreatmentPage)
    .sort((a, b) => Number(tickedAtStart.has(b)) - Number(tickedAtStart.has(a)) || name(a).localeCompare(name(b)));
  const shown = treatmentPages.filter((p) => name(p).toLowerCase().includes(query.trim().toLowerCase()));
  const tickedTreatments = treatmentPages.filter((p) => value.includes(p));
  const keep = value.filter((p) => !treatmentPages.includes(p)); // Select all / Clear leave the named pages alone

  const box = (page: Page) => (
    <label key={page} className="flex min-h-9 cursor-pointer items-center gap-2">
      <input
        type="checkbox"
        checked={value.includes(page)}
        onChange={() => onChange(value.includes(page) ? value.filter((p) => p !== page) : [...value, page])}
        className="h-4 w-4 shrink-0 accent-rose"
      />
      <span className="min-w-0">
        {name(page)}
        {note?.(page) && <span className="text-muted-foreground"> ({note(page)})</span>}
      </span>
    </label>
  );

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-1.5 font-semibold text-foreground">{label}</legend>
      {NAMED_PAGES.filter((p) => options.includes(p)).map(box)}
      {treatmentPages.length > 0 && (
        <div className="rounded-xl border border-input">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-input px-3 py-2 text-xs text-muted-foreground">
            <span>Treatment pages · {tickedTreatments.length} selected</span>
            <span className="flex gap-3">
              <button type="button" onClick={() => onChange([...keep, ...treatmentPages])} className="font-semibold text-rose hover:underline">
                Select all
              </button>
              <button type="button" onClick={() => onChange(keep)} className="font-semibold text-rose hover:underline">
                Clear
              </button>
            </span>
          </div>
          {treatmentPages.length >= SEARCH_FROM && (
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search treatments…"
              aria-label="Search treatments"
              className="w-full border-b border-input bg-transparent px-3 py-2 text-sm focus:outline-none"
            />
          )}
          <div className={cn("overflow-y-auto px-3 py-1", compact ? "max-h-36" : "max-h-56")}>
            {shown.map(box)}
            {shown.length === 0 && <p className="py-2 text-xs text-muted-foreground">No treatments match.</p>}
          </div>
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}
