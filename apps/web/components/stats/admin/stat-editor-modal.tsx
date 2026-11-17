"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { useStatEditorForm, type StatFormValues } from "./use-stat-editor-form";
import type { StatAdmin } from "./use-stats-admin";

interface StatEditorModalProps {
  stat: StatAdmin | null; // null = adding a new stat
  onClose: () => void;
  onSaved: (stat: StatAdmin) => void;
}

const FIELDS: { name: keyof StatFormValues; label: string; hint?: string; long?: boolean }[] = [
  { name: "value", label: "Value", hint: "As it should appear, e.g. 1,800+ or 4.9/5" },
  { name: "label", label: "Label", hint: "Shown under the number, e.g. Families Supported" },
  { name: "note", label: "Note (optional)", hint: "A short line under the label on the website" },
  { name: "key", label: "Key (optional)", hint: "Only for stats used in fixed places, e.g. patient-rating for the homepage badge" },
  { name: "source_note", label: "Where does this number come from? (internal)", long: true },
];

export function StatEditorModal({ stat, onClose, onSaved }: StatEditorModalProps) {
  const { values, errors, formError, saving, setField, save } = useStatEditorForm(stat, onSaved);

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="lg"
      title={stat ? "Edit stat" : "Add stat"}
      description={
        stat?.status === "published"
          ? "Changes are saved and appear on the website straight away."
          : "New stats are saved as drafts. Publish one from the list to show it on the website."
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="stat-form" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      }
    >
      <form
        id="stat-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-4 text-sm"
      >
        {formError && (
          <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            {formError}
          </p>
        )}
        {FIELDS.map(({ name, label, hint, long }) => {
          const Field = long ? Textarea : Input;
          return (
            <div key={name} className="min-w-0 space-y-1.5">
              <label htmlFor={`stat-${name}`} className="font-semibold text-foreground">
                {label}
              </label>
              <Field
                id={`stat-${name}`}
                value={values[name]}
                onChange={(e) => setField(name, name === "key" ? e.target.value.toLowerCase() : e.target.value)}
                error={errors[name]}
              />
              {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            </div>
          );
        })}
      </form>
    </Modal>
  );
}
