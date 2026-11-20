import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import type { PageData } from "@/lib/pages";
import { cn } from "@/lib/utils";

const HIGHLIGHTS = [
  { title: "In-house lab", detail: "Embryology work done on site" },
  { title: "Private rooms", detail: "For you and your partner" },
  { title: "Recovery area", detail: "Calm, with nursing care close by" },
  { title: "Step-free access", detail: "Easy entry throughout" },
];

/**
 * Lines between the highlights: stacked on phones (one column), a 2 × 2 grid on tablets, one row on
 * desktop.
 */
function dividers(i: number) {
  return cn(
    i > 0 && "border-t", // phones: a line above all but the first
    i < 2 ? "sm:border-t-0" : "sm:border-t", // tablets: a line above the second row only
    i % 2 === 1 ? "sm:border-l" : "sm:border-l-0", // tablets: a line between the two columns
    "lg:border-t-0",
    i > 0 ? "lg:border-l" : "lg:border-l-0" // desktop: a line before all but the first
  );
}

/** The Facility header: title and intro from Admin → Pages, then four highlights in one strip. */
export function FacilityHero({ page }: { page: PageData }) {
  return (
    <header className="bg-gradient-to-b from-blush to-white pb-14 pt-32 md:pb-20 md:pt-40">
      <div className="container mx-auto max-w-[1120px] px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">{page.title}</h1>
          {page.body && (
            <RichTextRenderer content={page.body} className="mt-4 !text-lg text-mutedInk [&_p]:mb-0" />
          )}
        </div>

        <ul className="mt-10 grid grid-cols-1 rounded-2xl border border-line bg-white shadow-xs sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item, i) => (
            <li key={item.title} className={cn("border-line px-5 py-4", dividers(i))}>
              <b className="block text-sm text-ink">{item.title}</b>
              <span className="text-xs text-mutedInk">{item.detail}</span>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
