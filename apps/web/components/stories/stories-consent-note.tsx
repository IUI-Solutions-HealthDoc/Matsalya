import { ShieldCheck } from "lucide-react";

/** The consent and no-promise note under the story cards. */
export function StoriesConsentNote() {
  return (
    <aside className="mt-10 flex items-start gap-3 rounded-2xl border border-sky-2 bg-sky/60 px-5 py-4 text-sm leading-relaxed text-mutedInk sm:px-6">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sky-ink" aria-hidden="true" />
      <p>
        <strong className="font-semibold text-ink">Shared with consent.</strong> Names and photos appear only
        with written permission, and any family can ask us to remove their story at any time. Every journey is
        different, and these stories are not a promise of any particular result.
      </p>
    </aside>
  );
}
