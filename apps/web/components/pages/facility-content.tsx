import { Breadcrumb } from "@/components/common/breadcrumb";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { PhotoGallery } from "@/components/pages/photo-gallery";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section, SectionHeader } from "@/components/ui/section";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import type { PageData } from "@/lib/pages";

const CRUMBS: Crumb[] = [["Our Facility", "/facility"]];

/** The Facility page content. Used by /facility and its admin preview. */
export function FacilityContent({ page }: { page: PageData }) {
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
