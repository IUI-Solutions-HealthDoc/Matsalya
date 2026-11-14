import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { PhotoGallery } from "@/components/pages/photo-gallery";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section, SectionHeader } from "@/components/ui/section";
import { loadOrDefer } from "@/lib/cache";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import { getPage } from "@/lib/pages";

const SLUG = "facility";
const CRUMBS: Crumb[] = [["Our Facility", `/${SLUG}`]];

export async function generateMetadata(): Promise<Metadata> {
  // If the API is down, skip the title quietly: the page itself then shows error.tsx
  const page = await getPage(SLUG).catch(() => null);
  if (!page) return {};
  return {
    title: page.meta_title ? { absolute: page.meta_title } : page.title,
    description: page.meta_description ?? undefined,
  };
}

export default async function FacilityPage() {
  const page = await loadOrDefer(getPage(SLUG));
  if (!page) notFound(); // not published yet
  const gallery = page.gallery ?? [];

  return (
    <>
      <JsonLd graph={[breadcrumbList(CRUMBS)]} />
      <Section tone="blush-fade">
        <Breadcrumb crumbs={CRUMBS} />
        <div className="max-w-3xl">
          <span className="eyebrow mb-3 block">Our Facility</span>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">
            {page.title}
          </h1>
          <RichTextRenderer content={page.body} className="mt-6" />
        </div>
      </Section>

      {gallery.length > 0 && (
        <Section tone="white">
          <SectionHeader
            eyebrow="Facility Tour"
            title="Take a look around"
            description="Our embryology lab, consultation rooms and recovery areas."
          />
          <PhotoGallery images={gallery} />
        </Section>
      )}

      <ConsultationCta
        title="Visit us in person"
        description="Send us a request and our team will call you back to arrange a visit."
      />
    </>
  );
}
