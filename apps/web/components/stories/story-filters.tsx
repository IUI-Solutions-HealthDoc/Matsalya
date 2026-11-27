import Link from "next/link";
import { cn } from "@/lib/utils";
import { shortTreatmentName, type StoryTreatment } from "@/lib/stories";

interface StoryFiltersProps {
  treatments: StoryTreatment[];
  /** The chosen treatment's slug, or undefined for "All". */
  active?: string;
}

const chip = "inline-flex min-h-9 items-center rounded-full border px-4 text-sm font-semibold transition-colors";
const chipOn = "border-rose bg-rose text-white shadow-sm";
const chipOff = "border-line bg-white text-ink hover:border-rose hover:text-rose";

/**
 * "All" plus one chip per treatment that has stories. Plain links (?treatment=ivf), so each
 * filter has its own address and works with paging and without JavaScript.
 */
export function StoryFilters({ treatments = [], active }: StoryFiltersProps) {
  if (!treatments || treatments.length < 2) return null; // nothing to choose between

  const options = [
    { slug: undefined, label: "All" },
    ...treatments.map((t) => ({ slug: t.slug, label: shortTreatmentName(t.title) })),
  ];

  return (
    <nav aria-label="Filter stories by treatment" className="flex flex-wrap justify-center gap-2.5">
      {options.map(({ slug, label }) => {
        const isActive = slug === active;
        return (
          <Link
            key={slug ?? "all"}
            href={slug ? `/success-stories?treatment=${slug}` : "/success-stories"}
            aria-current={isActive ? "page" : undefined}
            scroll={false}
            className={cn(chip, isActive ? chipOn : chipOff)}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
