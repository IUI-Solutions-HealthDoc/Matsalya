import { cn } from "@/lib/utils";

/** The border of a form box: red when its field has an error (works on an input or its wrapper). */
export const fieldBorder = (error: string | null) =>
  error
    ? "border-destructive focus-within:ring-2 focus-within:ring-destructive/20"
    : "border-line focus-within:border-rose focus-within:ring-2 focus-within:ring-blush-2";

/** A grey hint under a form box, replaced by the error in red when there is one. */
export function FieldHint({ id, error, children }: { id: string; error: string | null; children?: React.ReactNode }) {
  if (!error && !children) return null;
  return (
    <p id={id} aria-live="polite" className={cn("text-xs", error ? "font-medium text-destructive" : "text-mutedInk")}>
      {error ?? children}
    </p>
  );
}
