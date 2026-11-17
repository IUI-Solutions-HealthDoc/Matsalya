import { Breadcrumb } from "@/components/common/breadcrumb";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { Accreditations } from "@/components/pages/accreditations";
import { PhotoGallery } from "@/components/pages/photo-gallery";
import type { SiteSettingsData } from "@/components/settings/types";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section, SectionHeader } from "@/components/ui/section";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import type { PageData } from "@/lib/pages";

const CRUMBS: Crumb[] = [["About Us", "/about"]];

/** The About page content. Used by /about and its admin preview. */
export function AboutContent({ page, settings }: { page: PageData; settings: SiteSettingsData }) {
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
