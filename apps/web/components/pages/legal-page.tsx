import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/components/common/json-ld";
import { LegalBody } from "@/components/pages/legal/legal-body";
import { LegalHeader } from "@/components/pages/legal/legal-header";
import { LegalToc } from "@/components/pages/legal/legal-toc";
import { loadOrDefer } from "@/lib/cache";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import { splitLegalDoc } from "@/lib/legal";
import { getPage, type PageData } from "@/lib/pages";
import { cn } from "@/lib/utils";

/** SEO title and description for a legal page. */
export async function legalPageMetadata(slug: string): Promise<Metadata> {
  // If the API is down, skip the title quietly: the page itself then shows error.tsx
  const page = await getPage(slug).catch(() => null);
  if (!page) return {};
  return {
    title: page.meta_title ? { absolute: page.meta_title } : page.title,
    description: page.meta_description ?? undefined,
  };
}

/** Privacy Policy and Terms: the live text with its version and last-updated date. */
export async function LegalPage({ slug }: { slug: string }) {
  const page = await loadOrDefer(getPage(slug));
  if (!page) notFound(); // not published yet

  return <LegalArticle page={page} />;
}

// Each legal page links to the other at the end
const SEE_ALSO: Record<string, { href: string; label: string }> = {
  "privacy-policy": { href: "/terms", label: "Terms of Service" },
  terms: { href: "/privacy-policy", label: "Privacy Policy" },
};

/**
 * A legal page's content. Used by the live page and its admin preview. The admin writes it in
 * Admin → Pages: each Heading 2 starts a numbered section (listed under "On this page"), text before
 * the first heading shows in the "In short" box, and the SEO description is the line under the title.
 */
export function LegalArticle({ page }: { page: PageData }) {
  const crumbs: Crumb[] = [[page.title, `/${page.slug}`]];
  const lastUpdated = new Date(page.published_at || page.updated_at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const parts = splitLegalDoc(page.body);
  const seeAlso = SEE_ALSO[page.slug];

  return (
    <article className="min-h-screen pb-16 md:pb-24">
      <JsonLd graph={[breadcrumbList(crumbs)]} />
      <LegalHeader title={page.title} summary={page.meta_description} updated={lastUpdated} version={page.version} />

      <div
        className={cn(
          "container mx-auto px-6",
          parts.sections.length > 0
            ? "grid max-w-[1040px] grid-cols-1 gap-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16"
            : "max-w-[720px]"
        )}
      >
        {parts.sections.length > 0 && (
          <div>
            <LegalToc sections={parts.sections.map(({ id, title }) => ({ id, title }))} />
          </div>
        )}
        <div className="min-w-0 max-w-[680px]">
          <LegalBody {...parts} />
          {seeAlso && (
            <p className="mt-12 border-t border-line pt-6 text-sm text-mutedInk">
              Also see our{" "}
              <Link href={seeAlso.href} className="font-semibold text-rose hover:underline">
                {seeAlso.label}
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
