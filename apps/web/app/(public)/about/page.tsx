import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { Accreditations } from "@/components/pages/accreditations";
import { PhotoGallery } from "@/components/pages/photo-gallery";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section, SectionHeader } from "@/components/ui/section";
import { loadOrDefer } from "@/lib/cache";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import { getPage } from "@/lib/pages";
import { getSiteSettings } from "@/lib/site";

const SLUG = "about";
const CRUMBS: Crumb[] = [["About Us", `/${SLUG}`]];

export async function generateMetadata(): Promise<Metadata> {
  // If the API is down, skip the title quietly: the page itself then shows error.tsx
  const page = await getPage(SLUG).catch(() => null);
  if (!page) return {};
  return {
    title: page.meta_title ? { absolute: page.meta_title } : page.title,
    description: page.meta_description ?? undefined,
  };
}

export default async function AboutPage() {
  const [page, settings] = await Promise.all([
    loadOrDefer(getPage(SLUG)),
    getSiteSettings(), // falls back to built-in defaults if the API is down
  ]);
  if (!page) notFound(); // not published yet
  const gallery = page.gallery ?? [];

  return (
    <>
      <JsonLd graph={[breadcrumbList(CRUMBS)]} />
      <Section tone="blush-fade">
        <Breadcrumb crumbs={CRUMBS} />
        <div className="max-w-3xl">
          <span className="eyebrow mb-3 block">About Us</span>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">
            {page.title}
          </h1>
          <RichTextRenderer content={page.body} className="mt-6" />
        </div>
      </Section>

      {gallery.length > 0 && (
        <Section tone="white">
          <PhotoGallery images={gallery} />
        </Section>
      )}

      <Section tone="white">
        <SectionHeader
          eyebrow="Registered & Accredited"
          title="Care you can verify"
          description="Our registration and accreditations, so you can check them for yourself."
        />
        <Accreditations
          artRegistrationNo={settings.art_registration_no}
          accreditations={settings.accreditations}
        />
      </Section>

      <ConsultationCta
        title="Talk to our team"
        description="Send us a request and our team will call you back to answer your questions."
      />
    </>
  );
}
