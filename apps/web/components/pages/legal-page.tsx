import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { JsonLd } from "@/components/common/json-ld";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { loadOrDefer } from "@/lib/cache";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import { getPage, type PageData } from "@/lib/pages";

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

/** A legal page's content. Used by the live page and its admin preview. */
export function LegalArticle({ page }: { page: PageData }) {
  const crumbs: Crumb[] = [[page.title, `/${page.slug}`]];
  const lastUpdated = new Date(page.published_at || page.updated_at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <article className="pt-24 pb-12 md:pt-32 md:pb-20 min-h-screen">
      <JsonLd graph={[breadcrumbList(crumbs)]} />
      <div className="container mx-auto max-w-[840px] px-6">
        <Breadcrumb crumbs={crumbs} />

        <header className="mb-8 border-b border-line pb-6">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink">{page.title}</h1>
          <p className="mt-3 text-xs text-mutedInk">
            Version {page.version} · Last updated {lastUpdated}
          </p>
        </header>

        <RichTextRenderer content={page.body} />
      </div>
    </article>
  );
}
