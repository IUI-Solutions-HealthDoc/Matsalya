import { Breadcrumb } from "@/components/common/breadcrumb";
import { ConsultationCta } from "@/components/common/consultation-cta";
import { JsonLd } from "@/components/common/json-ld";
import { AboutGlance } from "@/components/pages/about-glance";
import { AboutOffer, AboutPromise } from "@/components/pages/about-offer";
import { AboutApproach, AboutWhoWeAre } from "@/components/pages/about-story";
import { Accreditations } from "@/components/pages/accreditations";
import type { SiteSettingsData } from "@/components/settings/types";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section, SectionHeader } from "@/components/ui/section";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import type { PageData } from "@/lib/pages";

const CRUMBS: Crumb[] = [["About Us", "/about"]];

/**
 * The About page. Used by /about and its admin preview.
 * The admin edits the title, intro text and photo (Admin → Pages); the first gallery photo shows
 * faintly behind "Who we are". The facts bar and registrations come from Site Settings.
 */
export function AboutContent({ page, settings }: { page: PageData; settings: SiteSettingsData }) {
  const gallery = page.gallery ?? [];

  return (
    <>
      <JsonLd graph={[breadcrumbList(CRUMBS)]} />

      <header className="hero-radial pb-20 pt-12 sm:pb-24 sm:pt-16">
        <div className="container mx-auto max-w-[1120px] px-6">
          <Breadcrumb crumbs={CRUMBS} />
          <span className="eyebrow mb-3 block">About us</span>
          <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:text-[58px] lg:leading-[1.1]">
            {page.title}
          </h1>
          {page.body && (
            <RichTextRenderer
              content={page.body}
              className="mt-5 max-w-[640px] !text-lg text-[#3B2F37] sm:!text-xl [&_p]:!leading-relaxed"
            />
          )}
        </div>
      </header>

      {/* One soft pink-to-blue band runs behind the facts bar and "Who we are" */}
      <div className="bg-gradient-to-r from-white via-blush to-sky">
        <AboutGlance settings={settings} />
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

      <ConsultationCta
        title="Talk to our team"
        description="Send us a request and our team will call you back to answer your questions."
      />
    </>
  );
}
