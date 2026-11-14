"use client";

import { useState } from "react";
import { categoryLabel } from "@/components/faqs/faq-groups";
import { Input } from "@/components/ui/input";
import { SUGGESTED_CATEGORIES } from "./types";

const NEW = "__new__";

interface FaqCategoryFieldProps {
  value: string;
  onChange: (value: string) => void;
  inUse: string[]; // categories existing FAQs already use
  error?: string;
}

/** A dropdown of categories, plus "Add a new category…" for anything missing. */
export function FaqCategoryField({ value, onChange, inUse, error }: FaqCategoryFieldProps) {
  const options = Array.from(new Set([...SUGGESTED_CATEGORIES, ...inUse]));
  const [adding, setAdding] = useState(() => !options.includes(value));

  return (
    <div className="space-y-2">
      <select
        id="faq-category"
        value={adding ? NEW : value}
        onChange={(e) => {
          const picked = e.target.value;
          setAdding(picked === NEW);
          onChange(picked === NEW ? "" : picked);
        }}
        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-rose/20"
      >
        {options.map((c) => (
          <option key={c} value={c}>
            {categoryLabel(c)}
          </option>
        ))}
        <option value={NEW}>+ Add a new category…</option>
      </select>
      {adding ? (
        <Input
          aria-label="New category"
          placeholder="e.g. donor-programme"
          value={value}
          // Typed as words; saved as lowercase words joined by hyphens
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
          error={error}
          maxLength={50}
          autoFocus
        />
      ) : (
        error && <p className="text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
