import { FlaskConical, Stethoscope } from "lucide-react";

const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The small icon for a treatments hub group. */
export function GroupIcon({ group, className = "h-5 w-5" }: { group: string; className?: string }) {
  if (group === "women") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...LINE}>
        <circle cx="12" cy="9" r="5" />
        <path d="M12 14v7M9 18h6" />
      </svg>
    );
  }
  if (group === "men") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...LINE}>
        <circle cx="10" cy="14" r="5" />
        <path d="M14 10l6-6M15 4h5v5" />
      </svg>
    );
  }
  if (group === "advanced") return <FlaskConical className={className} aria-hidden="true" />;
  return <Stethoscope className={className} aria-hidden="true" />;
}
