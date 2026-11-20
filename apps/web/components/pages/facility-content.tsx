import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { FacilityAreas } from "@/components/pages/facility/facility-areas";
import { FacilityHero } from "@/components/pages/facility/facility-hero";
import { FacilityPractical } from "@/components/pages/facility/facility-practical";
import { FacilitySafety } from "@/components/pages/facility/facility-safety";
import { FacilityVisitSteps } from "@/components/pages/facility/facility-visit-steps";
import { PhotoGallery } from "@/components/pages/photo-gallery";
import { Section, SectionHeader } from "@/components/ui/section";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import type { PageData } from "@/lib/pages";

const CRUMBS: Crumb[] = [["Our Facility", "/facility"]];

/**
 * The Facility page. Used by /facility and its admin preview. The admin edits the title, intro and
 * gallery (Admin → Pages); the first four gallery photos illustrate the lab, consultation room,
 * recovery and waiting areas, in that order. The rest of the wording is written in the components.
 */
export function FacilityContent({ page }: { page: PageData }) {
  const gallery = page.gallery ?? [];

  return (
    <>
      <JsonLd graph={[breadcrumbList(CRUMBS)]} />
      <FacilityHero page={page} />
      <FacilityAreas photos={gallery.slice(0, 4)} />
      <FacilityVisitSteps />

      {gallery.length > 0 && (
        <Section>
          <SectionHeader align="center" eyebrow="Photo gallery" title="Take a look around" />
          <PhotoGallery images={gallery} />
        </Section>
      )}

      <FacilitySafety />
      <FacilityPractical />
      <ConsultationCta
        title="Start your own journey"
        description="Our team will call you to talk through your options, in confidence."
      />
    </>
  );
}
