import { cn } from "@/lib/utils";
import { categoryLabel } from "./categories";

interface FaqTopicMenuProps {
  categories: string[];
  active: string | null; // null while searching
  onSelect: (category: string) => void;
}

/** Topics: a menu on the left on tablets and desktops, one scrolling row on phones. */
export function FaqTopicMenu({ categories, active, onSelect }: FaqTopicMenuProps) {
  return (
    <nav aria-label="Topics" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:sticky md:top-24 md:mx-0 md:flex-col md:self-start md:overflow-visible md:px-0">
      {categories.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onSelect(c)}
          aria-pressed={c === active}
          className={cn(
            "flex min-h-10 shrink-0 items-center rounded-xl border-l-[3px] px-4 text-left text-sm font-semibold transition-colors",
            c === active ? "border-rose bg-blush text-rose" : "border-transparent text-mutedInk hover:bg-sky hover:text-sky-ink"
          )}
        >
          {categoryLabel(c)}
        </button>
      ))}
    </nav>
  );
}
