"use client";

import { RepeatableList } from "@/components/common/repeatable-list";
import { MAX_STEPS, type Step } from "./page-form";

interface PageStepsCardProps {
  steps: Step[];
  error?: string;
  onChange: (steps: Step[]) => void;
}

/** The "How it works" steps on the Second Opinion page. On a live page they wait for Publish, like the text. */
export function PageStepsCard({ steps, error, onChange }: PageStepsCardProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <RepeatableList
        label="How it works"
        hint={`The steps shown on the page, in order (up to ${MAX_STEPS}). With no steps, the page shows the 3 default steps.`}
        items={steps}
        fields={[
          { key: "title", label: "Step, e.g. Send a request" },
          { key: "description", label: "What happens in this step", long: true },
        ]}
        blank={{ title: "", description: "" }}
        addLabel="Add a step"
        error={error}
        max={MAX_STEPS}
        onChange={onChange}
      />
    </section>
  );
}
