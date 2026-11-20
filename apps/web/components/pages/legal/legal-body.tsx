import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { asDoc, hasText, type LegalParts } from "@/lib/legal";

// Bullets in rose (RichTextRenderer's own lists use plain discs); links bold rose, underlined on hover
const PROSE =
  "[&_li]:marker:text-rose [&_ul]:space-y-2 [&_p:last-child]:mb-0 [&_a]:font-semibold [&_a]:no-underline hover:[&_a]:underline";
// "In short" lists show a rose tick instead of a bullet
const TICK_LIST =
  "[&_ul]:list-none [&_ul]:pl-0 [&_li]:relative [&_li]:pl-7 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:font-semibold [&_li]:before:text-rose [&_li]:before:content-['✓']";

/**
 * The "In short" box (if the page has an intro) and the numbered sections. A page written without
 * Heading 2s has no sections, so its text shows plainly instead of all inside the "In short" box.
 */
export function LegalBody({ intro, sections }: LegalParts) {
  if (sections.length === 0) {
    return <RichTextRenderer content={asDoc(intro)} className={`min-w-0 ${PROSE}`} />;
  }

  return (
    <div className="min-w-0">
      {hasText(intro) && (
        <aside className="mb-12 rounded-2xl bg-sky/70 p-6 sm:p-7">
          <h2 className="mb-3 text-xl font-bold text-ink">In short</h2>
          <RichTextRenderer content={asDoc(intro)} className={`${PROSE} ${TICK_LIST}`} />
        </aside>
      )}

      {sections.map((section, i) => (
        <section key={section.id} className="mb-12 last:mb-0">
          <h2 id={section.id} className="flex scroll-mt-28 items-baseline gap-3 text-2xl font-bold tracking-tight text-ink">
            <span className="font-mono text-xs font-semibold text-rose" aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            {section.title}
          </h2>
          <RichTextRenderer content={asDoc(section.nodes)} className={`mt-3 ${PROSE}`} />
        </section>
      ))}
    </div>
  );
}
