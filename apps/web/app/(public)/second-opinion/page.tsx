import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { JsonLd } from "@/components/common/json-ld";
import { EnquiryForm } from "@/components/enquiry-form";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section } from "@/components/ui/section";
import { loadOrDefer } from "@/lib/cache";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import { getPage } from "@/lib/pages";

const SLUG = "second-opinion";
const CRUMBS: Crumb[] = [["Second Opinion", `/${SLUG}`]];

export async function generateMetadata(): Promise<Metadata> {
  // If the API is down, skip the title quietly: the page itself then shows error.tsx
  const page = await getPage(SLUG).catch(() => null);
  if (!page) return {};
  return {
    title: page.meta_title ? { absolute: page.meta_title } : page.title,
    description: page.meta_description ?? undefined,
  };
}

export default async function SecondOpinionPage() {
  const page = await loadOrDefer(getPage(SLUG));
  if (!page) notFound(); // not published yet

  return (
    <>
      <JsonLd graph={[breadcrumbList(CRUMBS)]} />
      <Section tone="blush-fade">
        <Breadcrumb crumbs={CRUMBS} />
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <div className="min-w-0">
            <span className="eyebrow mb-3 block">Case Review</span>
            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">
              {page.title}
            </h1>
            <RichTextRenderer content={page.body} className="mt-6" />
          </div>

          <div className="min-w-0 rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-xl font-bold text-ink">Request a case review</h2>
            <p className="mb-6 mt-2 text-sm text-mutedInk">
              Send us a request and our team will call you back to talk through your reports.
            </p>
            <EnquiryForm source={SLUG} />
          </div>
        </div>
      </Section>
    </>
  );
}
