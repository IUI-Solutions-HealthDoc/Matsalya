import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { serverFetch } from "@/lib/api";
import type { StaticPage } from "./types";

function getPage(slug: string): Promise<StaticPage> {
  return serverFetch<StaticPage>(`/pages/${slug}`, [`page:${slug}`], 3600);
}

/** SEO title and description for a legal page, with a fallback if the API is down. */
export async function legalPageMetadata(
  slug: string,
  fallbackTitle: string,
  fallbackDescription: string
): Promise<Metadata> {
  try {
    const page = await getPage(slug);
    return {
      title: page.meta_title || `${page.title} | Matsalya IVF Hospital`,
      description: page.meta_description || fallbackDescription,
    };
  } catch {
    return { title: `${fallbackTitle} | Matsalya IVF Hospital` };
  }
}

/** Privacy Policy and Terms: the live text with its version and last-updated date. */
export async function LegalPage({ slug }: { slug: string }) {
  let page: StaticPage;
  try {
    page = await getPage(slug);
  } catch {
    notFound();
  }

  const lastUpdated = new Date(page.published_at || page.updated_at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <article className="py-12 md:py-20 min-h-screen">
      <div className="container mx-auto max-w-[840px] px-6">
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-1.5 text-xs text-mutedInk">
          <Link href="/" className="hover:text-rose transition-colors">Home</Link>
          <ChevronRight className="h-3 w-3 text-mutedInk/50" />
          <span className="text-ink font-medium">{page.title}</span>
        </nav>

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
