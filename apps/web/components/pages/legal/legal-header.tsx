import { CalendarDays } from "lucide-react";

interface LegalHeaderProps {
  title: string;
  summary?: string | null;
  updated: string; // e.g. "1 October 2026"
  version: number;
}

const chip = "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink";

/** The centred title, a one-line summary, and "Updated" / "Version" chips. */
export function LegalHeader({ title, summary, updated, version }: LegalHeaderProps) {
  return (
    <header className="bg-gradient-to-b from-blush to-white pb-12 pt-32 text-center md:pb-14 md:pt-40">
      <div className="container mx-auto max-w-[760px] px-6">
        <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">{title}</h1>
        {summary && <p className="mt-4 text-lg text-mutedInk">{summary}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <span className={chip}>
            <CalendarDays className="h-3.5 w-3.5 text-mutedInk" aria-hidden="true" />
            Updated {updated}
          </span>
          <span className={chip}>Version {version}</span>
        </div>
      </div>
    </header>
  );
}
