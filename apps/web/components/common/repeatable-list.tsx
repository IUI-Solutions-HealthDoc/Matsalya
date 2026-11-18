"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Item = Record<string, string | null | undefined>;

interface RepeatableListProps<T extends Item> {
  label: React.ReactNode;
  hint: string;
  items: T[];
  fields: { key: keyof T & string; label: string; long?: boolean }[];
  blank: T; // a new, empty item
  addLabel: string;
  error?: string;
  max?: number; // hide "add" once there are this many
  onChange: (items: T[]) => void;
}

/** An editable list of small items: add, remove, move up or down. Used for treatment and page steps. */
export function RepeatableList<T extends Item>(props: RepeatableListProps<T>) {
  const { label, hint, items, fields, blank, addLabel, error, max, onChange } = props;
  const update = (i: number, patch: Partial<T>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i: number, to: number) => {
    const next = [...items];
    next.splice(to, 0, ...next.splice(i, 1));
    onChange(next);
  };

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-semibold text-foreground">{label}</legend>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {items.map((item, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">{i + 1}</span>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move item ${i + 1} up`}>
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label={`Move item ${i + 1} down`}>
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove item ${i + 1}`} className="text-destructive">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {fields.map(({ key, label: fieldLabel, long }) => {
            const Control = long ? Textarea : Input;
            return (
              <Control
                key={key}
                aria-label={`${fieldLabel} ${i + 1}`}
                placeholder={fieldLabel}
                value={item[key] ?? ""}
                onChange={(e) => update(i, { [key]: e.target.value } as Partial<T>)}
              />
            );
          })}
        </div>
      ))}
      {error && <p className="text-xs text-destructive">{error}</p>}
      {(max === undefined || items.length < max) && (
        <Button variant="outline" size="sm" className="h-9 gap-1.5" onClick={() => onChange([...items, { ...blank }])}>
          <Plus className="h-4 w-4" />
          {addLabel}
        </Button>
      )}
    </fieldset>
  );
}
