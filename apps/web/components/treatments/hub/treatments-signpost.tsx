import Link from "next/link";
import { CalendarHeart, FileHeart, HeartHandshake, MessagesSquare, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Plaque {
  href: string;
  title: string;
  note: string;
  icon: LucideIcon;
  tone: "main" | "pink" | "blue";
}

const PLAQUES: Plaque[] = [
  { href: "/book-appointment", title: "Book a consultation", note: "Meet our fertility specialist", icon: CalendarHeart, tone: "main" },
  { href: "/second-opinion", title: "Get a second opinion", note: "We review your past reports", icon: FileHeart, tone: "blue" },
  { href: "/faqs", title: "Common questions", note: "Answers before you visit", icon: MessagesSquare, tone: "pink" },
  { href: "/facility", title: "See our clinic", note: "Rooms, lab and equipment", icon: HeartHandshake, tone: "blue" },
];

const TONE = {
  main: {
    plaque:
      "bg-wine text-white shadow-[0_18px_30px_-20px_rgb(90_33_64/0.8)] focus-visible:ring-2 focus-visible:ring-rose focus-visible:ring-offset-2",
    tile: "bg-wine-line text-wine-text",
    note: "text-wine-muted",
    screw: "bg-white/25",
  },
  // White plaques: pointing at one gives it a thin outline and fills its icon square
  pink: {
    plaque: "bg-white text-ink ring-1 ring-line hover:ring-rose/60 focus-visible:ring-rose/60",
    tile: "bg-blush text-rose group-hover:bg-rose group-hover:text-white group-focus-visible:bg-rose group-focus-visible:text-white",
    note: "text-mutedInk",
    screw: "bg-line",
  },
  blue: {
    plaque: "bg-white text-ink ring-1 ring-line hover:ring-sky-ink/60 focus-visible:ring-sky-ink/60",
    tile: "bg-sky text-sky-ink group-hover:bg-sky-ink group-hover:text-white group-focus-visible:bg-sky-ink group-focus-visible:text-white",
    note: "text-mutedInk",
    screw: "bg-line",
  },
};

/** "Where to next": four small plaques, like room signs on a clinic corridor wall, under the Treatments heading. */
export function TreatmentsSignpost() {
  return (
    <nav aria-labelledby="signpost-title">
      {/* The title sits between two thin lines, like a sign's header */}
      <div className="mb-7 flex items-center gap-4">
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-transparent to-rose/30" />
        <h2 id="signpost-title" className="font-mono text-[13px] font-semibold uppercase tracking-[0.16em] text-rose">
          Where to next
        </h2>
        <span aria-hidden className="h-px flex-1 bg-gradient-to-l from-transparent to-rose/30" />
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        {PLAQUES.map(({ href, title, note, icon: Icon, tone }) => (
          <li key={href} className="min-w-0">
            <Link
              href={href}
              className={cn(
                "group relative grid h-full grid-cols-1 gap-2 rounded-[18px] px-3 pb-3 pt-[22px] shadow-[0_18px_30px_-24px_rgb(43_33_40/0.6)] outline-none transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 motion-reduce:transition-none sm:grid-cols-[44px_minmax(0,1fr)] sm:items-center sm:gap-3",
                TONE[tone].plaque
              )}
            >
              {/* The plaque's two screws */}
              <span aria-hidden className={cn("absolute left-2.5 top-2 size-1.5 rounded-full", TONE[tone].screw)} />
              <span aria-hidden className={cn("absolute right-2.5 top-2 size-1.5 rounded-full", TONE[tone].screw)} />
              <span className={cn("grid size-11 place-items-center rounded-xl transition-colors duration-300", TONE[tone].tile)}>
                <Icon aria-hidden className="size-6" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold leading-snug">{title}</span>
                <span className={cn("block text-[13px] leading-snug", TONE[tone].note)}>{note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
