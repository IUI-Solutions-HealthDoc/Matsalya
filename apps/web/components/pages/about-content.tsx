import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { AboutCareCircle } from "@/components/pages/about/about-care-circle";
import { AboutFacilityStrip } from "@/components/pages/about/about-facility-strip";
import { AboutHero } from "@/components/pages/about/about-hero";
import { AboutSteps } from "@/components/pages/about/about-steps";
import { AboutValues } from "@/components/pages/about/about-values";
import { AboutVerify } from "@/components/pages/about/about-verify";
import { ReviewsSection } from "@/components/reviews/reviews-section";
import type { GalleryImage } from "@/components/pages/photo-gallery";
import type { SiteSettingsData } from "@/components/settings/types";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import type { PageData } from "@/lib/pages";
import type { ReviewItem } from "@/lib/reviews";

const CRUMBS: Crumb[] = [["About Us", "/about"]];

interface AboutContentProps {
  page: PageData;
  settings: SiteSettingsData;
  reviews: ReviewItem[]; // published reviews ticked for the About page (Admin → Reviews)
  facilityPhotos: GalleryImage[]; // the Facility page's gallery; the first three show in "See our facility"
}

/**
 * The About page. Used by /about and its admin preview.
 * The admin edits the title, intro text and photo (Admin → Pages; the first gallery photo shows faintly
 * in the header). The Facility page's photos show in the facility strip, and the registration details
 * come from Site Settings. The values, team roles and steps are written in the components for now.
 */
export function AboutContent({ page, settings, reviews, facilityPhotos }: AboutContentProps) {
  return (
    <>
      <JsonLd graph={[breadcrumbList(CRUMBS)]} />
      <AboutHero page={page} photo={page.gallery?.[0]} />
      <AboutValues />
      <AboutCareCircle />
      <AboutSteps />
      <AboutFacilityStrip photos={facilityPhotos.slice(0, 3)} />
      <ReviewsSection reviews={reviews} title="Patient reviews" description="Families we have cared for" />
      <AboutVerify artRegistrationNo={settings.art_registration_no} accreditations={settings.accreditations} />
      <ConsultationCta
        title="Start your own journey"
        description="Our team will call you to talk through your options, in confidence."
      />
    </>
  );
}
