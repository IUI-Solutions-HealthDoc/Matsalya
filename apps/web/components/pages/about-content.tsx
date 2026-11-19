import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { AboutGlance } from "@/components/pages/about-glance";
import { AboutOffer, AboutPromise } from "@/components/pages/about-offer";
import { AboutApproach, AboutWhoWeAre } from "@/components/pages/about-story";
import { Accreditations } from "@/components/pages/accreditations";
import { ReviewsSection } from "@/components/reviews/reviews-section";
import type { SiteSettingsData } from "@/components/settings/types";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section, SectionHeader } from "@/components/ui/section";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import type { PageData } from "@/lib/pages";
import type { ReviewItem } from "@/lib/reviews";

const CRUMBS: Crumb[] = [["About Us", "/about"]];

interface AboutContentProps {
  page: PageData;
  settings: SiteSettingsData;
  reviews: ReviewItem[]; // published reviews ticked for the About page (Admin → Reviews)
}

/**
 * The About page. Used by /about and its admin preview.
 * The admin edits the title, intro text and photo (Admin → Pages); the first gallery photo shows
 * faintly behind "Who we are". The fact pills and registrations come from Site Settings.
 */
export function AboutContent({ page, settings, reviews }: AboutContentProps) {
  const gallery = page.gallery ?? [];

  return (
    <>
      <JsonLd graph={[breadcrumbList(CRUMBS)]} />

      <header className="hero-radial pb-16 pt-28 sm:pb-20 sm:pt-32">
        <div className="container mx-auto max-w-[1120px] px-6">
          <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:text-[58px] lg:leading-[1.1]">
            {page.title}
          </h1>
          {page.body && (
            <RichTextRenderer
              content={page.body}
              className="mt-5 max-w-[640px] !text-lg text-[#3B2F37] sm:!text-xl [&_p]:!leading-relaxed"
            />
          )}
          <AboutGlance settings={settings} />
        </div>
      </header>

      <div className="bg-gradient-to-r from-white via-blush to-sky">
        <AboutWhoWeAre photo={gallery[0]} />
      </div>

      <AboutApproach />
      <AboutOffer />
      <AboutPromise />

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

      <ReviewsSection reviews={reviews} eyebrow="Families we've cared for" title="One step at a time" />

      <ConsultationCta
        title="Talk to our team"
        description="Send us a request and our team will call you back to answer your questions."
      />
    </>
  );
}
