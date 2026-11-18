import { Check } from "lucide-react";

// Kept in code: general situations that rarely change (the steps and questions are in the admin)
const REASONS = [
  "Earlier IVF or IUI cycles didn't work",
  "You have questions about your embryos",
  "No clear reason has been found",
  "You're unsure about extra treatments you were offered",
];

/** "Is this for you?" as four boxes, two per row (one per row on very small phones). */
export function SecondOpinionReasons() {
  return (
    <section aria-labelledby="reasons-heading" className="min-w-0">
      <h2 id="reasons-heading" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        Is this for you?
      </h2>
      <ul className="mt-6 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
        {REASONS.map((reason) => (
          <li key={reason} className="flex flex-col gap-3 rounded-2xl border border-sky-2 bg-white p-4 sm:p-5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-ink text-white" aria-hidden="true">
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
            <span className="font-semibold leading-snug text-ink">{reason}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
