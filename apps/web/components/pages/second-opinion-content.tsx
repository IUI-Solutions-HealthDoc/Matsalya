import React from "react";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { JsonLd } from "@/components/common/json-ld";
import { EnquiryForm } from "@/components/enquiry-form";
import { RichTextRenderer } from "@/components/ui/rich-text-renderer";
import { Section } from "@/components/ui/section";
import { breadcrumbList, type Crumb } from "@/lib/json-ld";
import type { PageData } from "@/lib/pages";
import { SecondOpinionReasons } from "./second-opinion-reasons";
import { SecondOpinionProcess } from "./second-opinion-process";
import { SecondOpinionFaqs } from "./second-opinion-faqs";
import { ShieldCheck, Award, FileCheck2 } from "lucide-react";

const SLUG = "second-opinion";
const CRUMBS: Crumb[] = [["Second Opinion", `/${SLUG}`]];

const TRUST_PILLARS = [
  { icon: ShieldCheck, label: "100% Confidential" },
  { icon: Award, label: "Senior Embryologist Review" },
  { icon: FileCheck2, label: "No Re-test Pressure" },
];

/** The Second Opinion page content. Used by /second-opinion and its admin preview. */
export function SecondOpinionContent({ page }: { page: PageData }) {
  return (
    <>
      <JsonLd graph={[breadcrumbList(CRUMBS)]} />
      <Section tone="blush-fade" className="py-12 sm:py-16 md:py-20">
        <Breadcrumb crumbs={CRUMBS} />

        {/* Hero Section */}
        <div className="max-w-3xl mb-12 sm:mb-16">
          <span className="eyebrow mb-2.5 block">Senior Fertility &amp; Embryology Review</span>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl md:text-5xl">
            {page.title || "Get a Second Opinion on Your Fertility Journey"}
          </h1>

          {/* Intro copy: smoothly incorporates CMS rich text if present */}
          {page.body ? (
            <div className="mt-4 text-base sm:text-lg text-mutedInk leading-relaxed">
              <RichTextRenderer content={page.body} />
            </div>
          ) : (
            <p className="mt-4 text-base sm:text-lg text-mutedInk leading-relaxed">
              If you have faced unexpected IVF cycle outcomes, implantation failures, or unanswered questions at another clinic, our senior medical team provides an objective, empathetic audit of your medical records.
            </p>
          )}

          {/* Quick Trust Badges */}
          <div className="flex flex-wrap items-center gap-2.5 pt-5">
            {TRUST_PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.label}
                  className="flex items-center gap-2 rounded-full border border-line bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-ink shadow-2xs"
                >
                  <Icon className="h-3.5 w-3.5 text-rose shrink-0" />
                  <span>{p.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Two-Column Responsive Grid */}
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Clinical Content & Guidance */}
          <div className="min-w-0 space-y-12 sm:space-y-14 lg:col-span-7">
            <SecondOpinionReasons />
            <SecondOpinionProcess />
            <SecondOpinionFaqs />
          </div>

          {/* Right Column: Sticky Consultation Form Card */}
          <div className="min-w-0 lg:col-span-5 lg:sticky lg:top-20">
            <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-lg max-h-[calc(100vh-5.5rem)] overflow-y-auto">
              <div className="mb-3">
                <span className="eyebrow block mb-0.5 text-[11px]">Case Review</span>
                <h2 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
                  Request a Case Review
                </h2>
                <p className="mt-1 text-xs text-mutedInk leading-snug">
                  Leave your contact details and our clinical coordination team will phone you to discuss your case history.
                </p>
              </div>

              <EnquiryForm source={SLUG} compact />

              <div className="mt-3 pt-2.5 border-t border-line/60 text-center">
                <p className="text-[11px] text-mutedInk leading-tight">
                  DPDP Act Compliant • Encrypted &amp; Strictly Confidential • We never contact your current clinic without consent.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
