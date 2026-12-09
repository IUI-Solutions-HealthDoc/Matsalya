import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ClipboardList, HeartHandshake, Microscope, Sofa } from "lucide-react";
import { JourneyChooser } from "@/components/home/journey-chooser";
import { TreatmentsCarousel } from "@/components/home/treatments-carousel";
import { FAQChat } from "@/components/home/faq-chat";
import { ReviewsSection } from "@/components/reviews/reviews-section";
import { DottedWave } from "@/components/common/dotted-wave";
import { ScrollReveal } from "@/components/common/scroll-reveal";
import { StatsGrid } from "@/components/common/stats-grid";
import { EnquiryForm } from "@/components/enquiry-form";
import { getSiteSettings, formatPhoneHref } from "@/lib/site";
import { JsonLd } from "@/components/common/json-ld";
import { medicalOrganization } from "@/lib/json-ld";
import { getReviews } from "@/lib/reviews";
import { getStats } from "@/lib/stats";

export const metadata = {
  // A complete title already, so skip the " | Matsalya IVF Hospital" ending the layout adds
  title: { absolute: "Matsalya IVF Hospital | World-Class Fertility Care in Noida" },
  description:
    "Accessible and world-class fertility care. Advanced embryology cleanroom laboratories, ethical care, and transparent clinical guidance.",
};

export default async function HomePage() {
  const [settings, stats, reviews] = await Promise.all([
    getSiteSettings(),
    getStats().catch(() => []),
    getReviews("home"), // none if the API is down
  ]);
  // The hero badge shows two published stats by key; any that aren't published are left out
  const rating = stats.find((s) => s.key === "patient-rating")?.value;
  const families = stats.find((s) => s.key === "families-supported")?.value;

  return (
    <div className="flex flex-col overflow-x-clip">
      <JsonLd graph={[medicalOrganization(settings)]} />
      {/* --------------------------------------------------------------------- */}
      {/* 1. HERO SECTION                                                       */}
      {/* --------------------------------------------------------------------- */}
      <section className="relative overflow-hidden hero-radial pt-28 pb-20 md:pt-36 md:pb-28">
        <div className="container mx-auto max-w-[1120px] px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-14 items-center">
            {/* Left Column: Headline, Lead & CTAs */}
            <div className="animate-hero-rise">
              <span className="eyebrow block mb-3">Fertility care in Noida</span>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-ink leading-[1.08] mb-5">
                A gentler way to begin{" "}
                <span className="text-rose">your family’s story.</span>
              </h1>
              <p className="text-lg text-mutedInk leading-relaxed max-w-lg mb-8">
                Choose where you are right now and we’ll show you a good place to start. Or leave your details and our clinical coordination team will call you.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3.5 mb-8">
                <Link
                  href="#book"
                  className="rounded-full bg-rose px-7 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-rose-hover transition-colors"
                >
                  Book Your Consultation
                </Link>
                <a
                  href={formatPhoneHref(settings.phone)}
                  className="rounded-full border border-rose bg-white px-7 py-3.5 text-sm font-semibold text-rose hover:bg-blush transition-colors"
                >
                  Call {settings.phone}
                </a>
              </div>

              {/* Trust Badges */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-mutedInk">
                <span className="flex items-center gap-1.5">
                  <span className="text-sky-ink font-bold">✓</span> ART Act registered
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-sky-ink font-bold">✓</span> Private consultation suites
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-sky-ink font-bold">✓</span> Honest, evidence-based guidance
                </span>
              </div>
            </div>

            {/* Right Column: Hero Collage */}
            <div className="relative h-[480px] sm:h-[520px] w-full max-w-[500px] mx-auto lg:ml-auto">
              {/* Soft background glow */}
              <div className="absolute right-0 top-0 h-72 w-72 rounded-full bg-sky-2/80 blur-2xl pointer-events-none" />

              {/* Main Pill Photo */}
              <div
                className="absolute left-[18%] top-0 h-[82%] w-[54%] overflow-hidden rounded-t-full rounded-b-3xl shadow-md border-4 border-white animate-hero-rise"
                style={{ animationDelay: "120ms" }}
              >
                <Image
                  src="https://images.pexels.com/photos/30072081/pexels-photo-30072081.jpeg?auto=compress&cs=tinysrgb&w=1000"
                  alt="Couple walking hand in hand at sunset"
                  fill
                  priority
                  className="object-cover"
                  sizes="300px"
                />
              </div>

              {/* Top Right Circular Photo */}
              <div
                className="absolute right-0 top-[8%] h-36 w-36 sm:h-40 sm:w-40 overflow-hidden rounded-full border-4 border-white shadow-lg animate-hero-rise"
                style={{ animationDelay: "220ms" }}
              >
                <Image
                  src="https://images.pexels.com/photos/1114425/pexels-photo-1114425.jpeg?auto=compress&cs=tinysrgb&w=800"
                  alt="Mother with newborn infant"
                  fill
                  className="object-cover"
                  sizes="160px"
                />
              </div>

              {/* Bottom Left Rounded Photo */}
              <div
                className="absolute left-0 bottom-[4%] h-44 w-48 overflow-hidden rounded-3xl border-4 border-white shadow-lg animate-hero-rise"
                style={{ animationDelay: "300ms" }}
              >
                <Image
                  src="https://images.pexels.com/photos/3845129/pexels-photo-3845129.jpeg?auto=compress&cs=tinysrgb&w=800"
                  alt="Doctor holding hands with patient in consultation"
                  fill
                  className="object-cover"
                  sizes="200px"
                />
              </div>

              {/* Floating Trust Badge: only published stats, so unconfirmed numbers never show */}
              {(rating || families) && (
                <div
                  className="absolute right-2 bottom-[8%] animate-hero-rise"
                  style={{ animationDelay: "380ms" }}
                >
                  <div className="rounded-2xl bg-white p-3.5 shadow-xl border border-line flex items-center gap-3 animate-gentle-float">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blush text-rose font-bold text-lg">
                      ★
                    </span>
                    <div>
                      {rating && <span className="block text-sm font-bold text-ink">{rating} Rating</span>}
                      {families && <span className="block text-xs text-mutedInk">From {families} families</span>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------------- */}
      {/* 2. INTERACTIVE JOURNEY CHOOSER                                        */}
      {/* --------------------------------------------------------------------- */}
      <section id="start" className="bg-sky py-20 border-y border-sky-2">
        <div className="container mx-auto max-w-[1120px] px-6">
          <ScrollReveal variant="fade-up">
            <div className="text-center max-w-xl mx-auto mb-10">
              <span className="eyebrow block mb-2">Personalized Starting Point</span>
              <h2 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
                Where are you in your journey?
              </h2>
              <p className="text-mutedInk text-sm mt-3">
                Fertility care is not one-size-fits-all. Select your current situation to see our clinical advice.
              </p>
            </div>
          </ScrollReveal>

          <ScrollReveal variant="fade-up" delay={120}>
            <JourneyChooser />
          </ScrollReveal>
        </div>
      </section>

      {/* --------------------------------------------------------------------- */}
      {/* 3. TREATMENTS & SERVICES CAROUSEL                                     */}
      {/* --------------------------------------------------------------------- */}
      <section id="care" className="py-24 bg-white">
        <div className="container mx-auto max-w-[1120px] px-6">
          <ScrollReveal variant="fade-up">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div>
                <span className="eyebrow block mb-2">Evidence-Based Care</span>
                <h2 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
                  Treatments &amp; Clinical Solutions
                </h2>
                <p className="text-mutedInk text-base mt-2 max-w-xl">
                  Hover or select any treatment to see who it is suited for and how our clinical protocols support your journey.
                </p>
              </div>
              <Link
                href="/treatments"
                className="text-sm font-bold text-rose hover:underline self-start md:self-end"
              >
                View All Treatments →
              </Link>
            </div>
          </ScrollReveal>

          <TreatmentsCarousel />
        </div>
      </section>

      {/* --------------------------------------------------------------------- */}
      {/* 4. IVF 4-STEP TIMELINE                                                */}
      {/* --------------------------------------------------------------------- */}
      <section id="ivf" className="py-20 bg-sky border-y border-sky-2">
        <div className="container mx-auto max-w-[1120px] px-6">
          <ScrollReveal variant="fade-up">
            <div className="text-center max-w-xl mx-auto mb-16">
              <span className="eyebrow block mb-2">Step-by-step clarity</span>
              <h2 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
                IVF, in four gentle steps.
              </h2>
              <p className="text-mutedInk text-sm mt-3">
                We demystify assisted reproduction so you feel informed, prepared, and confident at every stage.
              </p>
            </div>
          </ScrollReveal>

          {/* Timeline Nodes */}
          <div className="relative mx-auto max-w-2xl">
            {/* Center vertical dashed line */}
            <div className="absolute left-6 md:left-1/2 top-4 bottom-4 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-sky-ink/40 pointer-events-none" />

            <div className="space-y-12">
              {/* Step 1 */}
              <ScrollReveal variant="slide-right" delay={0}>
                <div className="relative flex flex-col md:flex-row items-start gap-8 pl-14 md:pl-0">
                  <div className="md:w-1/2 md:text-right md:pr-10">
                    <h3 className="text-xl font-bold text-ink mb-1">1. Gentle Stimulation</h3>
                    <p className="text-sm text-mutedInk leading-relaxed">
                      Customized medication tailored to your age and ovarian reserve, closely monitored by ultrasound to nurture healthy follicles.
                    </p>
                  </div>
                  <div className="absolute left-0 md:left-1/2 -translate-x-0 md:-translate-x-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-rose text-white font-bold text-sm shadow-md ring-8 ring-sky">
                    01
                  </div>
                  <div className="hidden md:block md:w-1/2" />
                </div>
              </ScrollReveal>

              {/* Step 2 */}
              <ScrollReveal variant="slide-left" delay={80}>
                <div className="relative flex flex-col md:flex-row items-start gap-8 pl-14 md:pl-0">
                  <div className="hidden md:block md:w-1/2" />
                  <div className="absolute left-0 md:left-1/2 -translate-x-0 md:-translate-x-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-rose text-white font-bold text-sm shadow-md ring-8 ring-sky">
                    02
                  </div>
                  <div className="md:w-1/2 md:pl-10">
                    <h3 className="text-xl font-bold text-ink mb-1">2. Egg Collection</h3>
                    <p className="text-sm text-mutedInk leading-relaxed">
                      A short, painless day-care retrieval performed under light anesthesia. You rest in private recovery suites and return home the same day.
                    </p>
                  </div>
                </div>
              </ScrollReveal>

              {/* Step 3 */}
              <ScrollReveal variant="slide-right" delay={120}>
                <div className="relative flex flex-col md:flex-row items-start gap-8 pl-14 md:pl-0">
                  <div className="md:w-1/2 md:text-right md:pr-10">
                    <h3 className="text-xl font-bold text-ink mb-1">3. Lab Fertilisation</h3>
                    <p className="text-sm text-mutedInk leading-relaxed">
                      Eggs and sperm are fertilized using standard IVF or high-precision ICSI, then cultured to Day-5 blastocyst in tri-gas incubators.
                    </p>
                  </div>
                  <div className="absolute left-0 md:left-1/2 -translate-x-0 md:-translate-x-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-rose text-white font-bold text-sm shadow-md ring-8 ring-sky">
                    03
                  </div>
                  <div className="hidden md:block md:w-1/2" />
                </div>
              </ScrollReveal>

              {/* Step 4 */}
              <ScrollReveal variant="slide-left" delay={160}>
                <div className="relative flex flex-col md:flex-row items-start gap-8 pl-14 md:pl-0">
                  <div className="hidden md:block md:w-1/2" />
                  <div className="absolute left-0 md:left-1/2 -translate-x-0 md:-translate-x-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-rose text-white font-bold text-sm shadow-md ring-8 ring-sky">
                    04
                  </div>
                  <div className="md:w-1/2 md:pl-10">
                    <h3 className="text-xl font-bold text-ink mb-1">4. Embryo Transfer</h3>
                    <p className="text-sm text-mutedInk leading-relaxed">
                      A quick, gentle transfer of the highest-grade blastocyst into the uterus using a soft catheter. No sedation required.
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------------- */}
      {/* 5. ABOUT / CLINICAL CENTRE HIGHLIGHTS                                 */}
      {/* --------------------------------------------------------------------- */}
      <section id="about" className="py-24 bg-white">
        <div className="container mx-auto max-w-[1120px] px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            {/* Mosaic Photo Grid */}
            <ScrollReveal variant="slide-right">
              <div className="grid grid-cols-2 gap-3.5 h-[400px]">
                <div className="relative row-span-2 overflow-hidden rounded-tl-[100px] rounded-br-2xl rounded-tr-2xl rounded-bl-2xl shadow-sm">
                  <Image
                    src="https://images.pexels.com/photos/8460157/pexels-photo-8460157.jpeg?auto=compress&cs=tinysrgb&w=800"
                    alt="Embryology Laboratory micromanipulator"
                    fill
                    className="object-cover"
                    sizes="260px"
                  />
                </div>
                <div className="relative overflow-hidden rounded-2xl shadow-sm">
                  <Image
                    src="https://images.pexels.com/photos/4021775/pexels-photo-4021775.jpeg?auto=compress&cs=tinysrgb&w=800"
                    alt="Private doctor consultation room"
                    fill
                    className="object-cover"
                    sizes="260px"
                  />
                </div>
                <div className="relative overflow-hidden rounded-tr-[100px] rounded-tl-2xl rounded-bl-2xl rounded-br-2xl shadow-sm">
                  <Image
                    src="https://images.pexels.com/photos/3845129/pexels-photo-3845129.jpeg?auto=compress&cs=tinysrgb&w=800"
                    alt="Comfortable recovery suite lounge"
                    fill
                    className="object-cover"
                    sizes="260px"
                  />
                </div>
              </div>
            </ScrollReveal>

            {/* Description & Verified Trust Stats */}
            <ScrollReveal variant="slide-left" delay={120}>
              <div>
                <span className="eyebrow block mb-2">Hospital Standards</span>
                <h2 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight mb-4">
                  A centre built around people.
                </h2>
                <p className="text-mutedInk text-base leading-relaxed mb-8">
                  Matsalya is designed to remove the clinical coldness from fertility medicine. Our Class 10,000 cleanroom embryology labs protect your embryos with uninterrupted tri-gas filtration, while private consultation suites ensure your family’s privacy is treated with dignified care.
                </p>

                {/* Verified stats from Site Stats (admin-managed) */}
                <StatsGrid className="pt-6 border-t border-line" />

                <div className="mt-8">
                  <Link
                    href="/facility"
                    className="inline-flex items-center gap-2 text-sm font-bold text-rose hover:text-rose-hover"
                  >
                    <span>Explore the Embryology Facility &amp; Photo Tour</span>
                    <span>→</span>
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------------- */}
      {/* 6. WHY MATSALYA / ETHICAL CARE PHILOSOPHY                             */}
      {/* --------------------------------------------------------------------- */}
      <section className="py-20 bg-gradient-to-b from-blush to-white border-t border-line">
        <div className="container mx-auto max-w-[1120px] px-6">
          <ScrollReveal variant="fade-up">
            <div className="max-w-2xl mx-auto text-center mb-16">
              <span className="eyebrow block mb-2">Our Clinical Commitment</span>
              <h2 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
                Medicine with a gentler touch.
              </h2>
              <p className="text-mutedInk text-base mt-3">
                We hold ourselves to the highest ethical and clinical benchmarks in reproductive science.
              </p>
            </div>
          </ScrollReveal>

          {/* 4 Pillars Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <ScrollReveal variant="fade-up" delay={0} className="h-full">
              <div className="h-full rounded-2xl bg-white p-6 shadow-sm border border-line">
                <div className="h-12 w-12 rounded-xl bg-blush-2 text-rose flex items-center justify-center mb-4">
                  <Microscope className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-bold text-lg text-ink mb-2">Single Clinical Standard</h3>
                <p className="text-xs text-mutedInk leading-relaxed">
                  Every family receives the exact same world-class laboratory technology and clinical attention without differentiation.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal variant="fade-up" delay={90} className="h-full">
              <div className="h-full rounded-2xl bg-white p-6 shadow-sm border border-line">
                <div className="h-12 w-12 rounded-xl bg-sky-2 text-sky-ink flex items-center justify-center mb-4">
                  <ClipboardList className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-bold text-lg text-ink mb-2">Clear Explanations</h3>
                <p className="text-xs text-mutedInk leading-relaxed">
                  No medical jargon or rushed protocols. We explain every test, medication, and embryology decision before moving forward.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal variant="fade-up" delay={180} className="h-full">
              <div className="h-full rounded-2xl bg-white p-6 shadow-sm border border-line">
                <div className="h-12 w-12 rounded-xl bg-blush-2 text-rose flex items-center justify-center mb-4">
                  <Sofa className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-bold text-lg text-ink mb-2">Private Spaces</h3>
                <p className="text-xs text-mutedInk leading-relaxed">
                  Discreet waiting areas and soundproof consultation suites designed for peace of mind and dignity.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal variant="fade-up" delay={270} className="h-full">
              <div className="h-full rounded-2xl bg-white p-6 shadow-sm border border-line">
                <div className="h-12 w-12 rounded-xl bg-sky-2 text-sky-ink flex items-center justify-center mb-4">
                  <HeartHandshake className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-bold text-lg text-ink mb-2">Warm Support</h3>
                <p className="text-xs text-mutedInk leading-relaxed">
                  Dedicated nursing coordinators and counsellors who stand alongside you through the emotional ups and downs.
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------------- */}
      {/* 7. PATIENT STORIES / POLAROIDS                                        */}
      {/* --------------------------------------------------------------------- */}
      <section id="stories" className="py-24 bg-blush border-y border-line">
        <div className="container mx-auto max-w-[1120px] px-6">
          <ScrollReveal variant="fade-up">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
              <div>
                <span className="eyebrow block mb-2">Verified Patient Journeys</span>
                <h2 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
                  Families we’ve walked with.
                </h2>
                <p className="text-mutedInk text-base mt-2 max-w-xl">
                  Real stories shared with explicit consent. Every pregnancy represents an individualized clinical journey.
                </p>
              </div>
              <Link
                href="/success-stories"
                className="text-sm font-bold text-rose hover:underline self-start md:self-end"
              >
                Read All Patient Stories →
              </Link>
            </div>
          </ScrollReveal>

          {/* Polaroid Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Story 1 */}
            <ScrollReveal variant="fade-up" delay={0}>
              <div className="bg-white p-4 pb-8 rounded-2xl shadow-md transform -rotate-1 hover:rotate-0 transition-transform duration-300">
                <div className="relative aspect-square w-full rounded-xl overflow-hidden mb-4 bg-blush-2">
                  <Image
                    src="https://images.pexels.com/photos/6248749/pexels-photo-6248749.jpeg?auto=compress&cs=tinysrgb&w=800"
                    alt="Priya and Alok with baby"
                    fill
                    className="object-cover"
                    sizes="320px"
                  />
                </div>
                <span className="inline-block rounded-full bg-sky px-3 py-1 text-xs font-bold text-sky-ink uppercase tracking-wide mb-2">
                  PCOS &amp; Low Reserve
                </span>
                <blockquote className="text-sm text-ink font-medium leading-relaxed mb-3">
                  “After 4 years of uncertainty, the clear stimulation protocol and calm explanations made our miracle possible.”
                </blockquote>
                <cite className="block text-xs font-semibold text-mutedInk not-italic">
                  — Priya &amp; Alok M. (Noida)
                </cite>
              </div>
            </ScrollReveal>

            {/* Story 2 */}
            <ScrollReveal variant="fade-up" delay={120} className="md:mt-6">
              <div className="bg-white p-4 pb-8 rounded-2xl shadow-md transform rotate-1 hover:rotate-0 transition-transform duration-300">
                <div className="relative aspect-square w-full rounded-xl overflow-hidden mb-4 bg-blush-2">
                  <Image
                    src="https://images.pexels.com/photos/31771715/pexels-photo-31771715.jpeg?auto=compress&cs=tinysrgb&w=800"
                    alt="Kavita and Rohan holding their newborn"
                    fill
                    className="object-cover"
                    sizes="320px"
                  />
                </div>
                <span className="inline-block rounded-full bg-sky px-3 py-1 text-xs font-bold text-sky-ink uppercase tracking-wide mb-2">
                  Second Opinion Success
                </span>
                <blockquote className="text-sm text-ink font-medium leading-relaxed mb-3">
                  “We arrived after 2 failed IVF attempts elsewhere. Re-evaluating our blastocyst quality was the turning point.”
                </blockquote>
                <cite className="block text-xs font-semibold text-mutedInk not-italic">
                  — Kavita &amp; Rohan T. (Delhi)
                </cite>
              </div>
            </ScrollReveal>

            {/* Story 3 */}
            <ScrollReveal variant="fade-up" delay={240}>
              <div className="bg-white p-4 pb-8 rounded-2xl shadow-md transform -rotate-1 hover:rotate-0 transition-transform duration-300">
                <div className="relative aspect-square w-full rounded-xl overflow-hidden mb-4 bg-blush-2">
                  <Image
                    src="https://images.pexels.com/photos/1114425/pexels-photo-1114425.jpeg?auto=compress&cs=tinysrgb&w=800"
                    alt="Sunita holding daughter"
                    fill
                    className="object-cover"
                    sizes="320px"
                  />
                </div>
                <span className="inline-block rounded-full bg-sky px-3 py-1 text-xs font-bold text-sky-ink uppercase tracking-wide mb-2">
                  Male Factor &amp; ICSI
                </span>
                <blockquote className="text-sm text-ink font-medium leading-relaxed mb-3">
                  “Treated with total respect and warmth. The embryologist personally explained our fertilization results.”
                </blockquote>
                <cite className="block text-xs font-semibold text-mutedInk not-italic">
                  — Sunita &amp; Deepesh K. (Ghaziabad)
                </cite>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------------- */}
      {/* 8. TESTIMONIAL QUOTES TABS                                            */}
      {/* --------------------------------------------------------------------- */}
      {/* One background behind reviews and FAQ: the FAQ glow fades up to the "Share your experience" button */}
      <div className="relative isolate bg-white">
      <ReviewsSection reviews={reviews} eyebrow="In their words" title="What families tell us" background="bg-transparent" />

      {/* --------------------------------------------------------------------- */}
      {/* 9. CHAT-BUBBLE FAQS                                                   */}
      {/* --------------------------------------------------------------------- */}
      <section id="faq" className="relative pt-24 pb-32">
        <div aria-hidden="true" className="faq-glow-layer pointer-events-none absolute inset-x-0 -top-80 -z-10 h-[1200px]" />
        <div className="container mx-auto max-w-[1120px] px-6">
          <ScrollReveal variant="fade-up">
            <div className="text-center max-w-xl mx-auto mb-14">
              <span className="eyebrow block mb-2">Common Inquiries</span>
              <h2 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">
                Ask away. We’ll answer.
              </h2>
              <p className="text-mutedInk text-sm mt-3">
                Clear, straightforward answers to the questions families ask us every day.
              </p>
            </div>
          </ScrollReveal>

          <FAQChat />

          <ScrollReveal variant="fade-in" delay={180}>
            <div className="text-center mt-12">
              <Link
                href="/faqs"
                className="text-sm font-bold text-rose hover:underline"
              >
                Browse Complete FAQ Knowledge Base →
              </Link>
            </div>
          </ScrollReveal>
        </div>
        <DottedWave className="pointer-events-none absolute inset-x-0 bottom-6 h-10 w-full" />
      </section>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* 10. BOOK CONSULTATION / CONTACT REQUEST FORM                          */}
      {/* --------------------------------------------------------------------- */}
      <section id="book" className="py-24 bg-gradient-to-b from-white via-blush/40 to-rose-50/40">
        <div className="container mx-auto max-w-[1120px] px-6">
          <ScrollReveal variant="zoom-in">
            <div className="mx-auto max-w-[960px] rounded-3xl bg-white border border-line shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            {/* Left Column: Hospitality Copy & Helpline */}
            <div className="lg:col-span-5 bg-gradient-to-br from-blush-2 via-sky-2 to-blush p-8 sm:p-10 flex flex-col justify-between">
              <div>
                <span className="eyebrow block mb-2">Book Your Consultation</span>
                <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight mb-4">
                  Every journey begins with a conversation.
                </h2>
                <p className="text-mutedInk text-sm leading-relaxed mb-6">
                  Our clinical coordination staff will call to confirm your appointment slot and answer your preliminary questions. Nothing is booked until we have spoken directly.
                </p>

                <div className="rounded-2xl bg-white/80 p-4 border border-line/60 space-y-1.5">
                  <div className="text-xs font-bold text-rose uppercase tracking-wide">Prefer to call right now?</div>
                  <a
                    href={formatPhoneHref(settings.phone)}
                    className="block text-lg font-bold text-ink hover:text-rose transition-colors"
                  >
                    {settings.phone}
                  </a>
                  <div className="text-xs text-mutedInk whitespace-pre-line">
                    OPD: {settings.opd_timings}
                  </div>
                </div>
              </div>

              <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden mt-8 shadow-sm">
                <Image
                  src="https://images.pexels.com/photos/5711635/pexels-photo-5711635.jpeg?auto=compress&cs=tinysrgb&w=800"
                  alt="Doctor consulting with prospective parents"
                  fill
                  className="object-cover"
                  sizes="350px"
                />
              </div>
            </div>

            {/* Right Column: Interactive Consultation Request Form */}
            <div className="lg:col-span-7 p-8 sm:p-10">
              <EnquiryForm source="homepage" />
            </div>
          </div>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
