interface FieldProps {
  label: React.ReactNode;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

/** A labelled form field with an optional hint and error message. */
export function Field({ label, htmlFor, hint, error, children }: FieldProps) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-foreground">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

export function Optional() {
  return <span className="font-normal text-muted-foreground">(optional)</span>;
}
