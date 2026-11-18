import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Stethoscope, Building2, Handshake, Phone, Mail, MapPin, Heart } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { FooterSocials } from "@/components/layout/footer-socials";
import { SITE } from "@/lib/site";
import type { SiteSettingsData } from "@/components/settings/types";

const FOOTER_COLUMNS = [
  {
    title: "Treatments",
    icon: Stethoscope,
    iconStyle: "bg-rose-100 text-rose-700 border border-rose-200/80",
    links: [
      { href: "/treatments", label: "All Treatments" },
      { href: "/treatments/ivf", label: "IVF & ICSI" },
      { href: "/treatments/iui", label: "IUI Treatment" },
      { href: "/second-opinion", label: "Second Opinion" },
      { href: "/success-stories", label: "Patient Stories" },
    ],
  },
  {
    title: "Hospital & Resources",
    icon: Building2,
    iconStyle: "bg-sky-100 text-sky-700 border border-sky-300/80",
    links: [
      { href: "/about", label: "About Us" },
      { href: "/facility", label: "Our Facility & Labs" },
      { href: "/blog", label: "Fertility Blog" },
      { href: "/faqs", label: "Frequently Asked Questions (FAQs)" },
      { href: "/contact", label: "Clinic Contact & Hours" },
    ],
  },
  {
    title: "Patient Support & Legal",
    icon: Handshake,
    iconStyle: "bg-indigo-100 text-indigo-700 border border-indigo-200/80",
    links: [
      { href: "/contact", label: "Book Consultation" },
      { href: "/privacy-policy", label: "Privacy & Data Policy" },
      { href: "/terms", label: "Terms of Service" },
    ],
  },
];

interface FooterProps {
  settings?: SiteSettingsData | null;
}

export function Footer({ settings }: FooterProps) {
  const hospitalName = settings?.hospital_name || SITE.name;
  const address = settings?.address || SITE.address;
  const email = settings?.email || SITE.email;
  const phone = settings?.phone || SITE.phoneDisplay;
  const artRegNo = settings?.art_registration_no || SITE.artRegistrationNo;
  const logoUrl = settings?.logo_media?.url;
  const accreditations = settings?.accreditations || [];

  const shortLocation = address.split(",").slice(-2).join(",").trim() || "Noida, India";

  return (
    <footer className="relative mt-20 border-t border-sky-200/70 bg-gradient-to-r from-sky-50 via-blush/40 to-sky-100/70 text-ink overflow-hidden">
      {/* Decorative Pastel Ambient Orbs (Soft Sky-Blue & Rose Glow) */}
      <div className="absolute top-0 right-0 -mr-24 -mt-24 w-[28rem] h-[28rem] rounded-full bg-gradient-to-br from-sky-200/40 via-blue-100/30 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-24 -mb-24 w-[28rem] h-[28rem] rounded-full bg-gradient-to-tr from-rose-200/30 via-blush-2/40 to-transparent blur-3xl pointer-events-none" />

      {/* Decorative Fluid Ambient Waves (Matches reference styling) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-40">
        <svg
          className="absolute -right-16 -top-12 w-[600px] h-[300px] text-sky-200/60"
          viewBox="0 0 600 300"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0 50 Q180 180 380 90 T600 160 L600 0 L0 0 Z"
            fill="currentColor"
          />
        </svg>
        <svg
          className="absolute -left-16 -bottom-12 w-[550px] h-[280px] text-rose-100/60"
          viewBox="0 0 550 280"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0 120 Q160 50 360 140 T550 80 L550 280 L0 280 Z"
            fill="currentColor"
          />
        </svg>
      </div>

      {/* Left Aesthetic Photo Accent: Seamlessly blended into background with soft feathering (No rigid borders or D-shape) */}
      <div className="absolute left-0 top-0 bottom-0 w-[260px] xl:w-[320px] hidden lg:block pointer-events-none select-none overflow-hidden">
        {/* Soft Radial Ambient Glow */}
        <div className="absolute -left-10 top-1/2 -translate-y-1/2 h-72 w-72 rounded-full bg-gradient-to-tr from-sky-300/35 via-rose-200/30 to-transparent blur-3xl" />

        {/* The Photo dissolving naturally into the background */}
        <div className="relative h-full w-full [mask-image:linear-gradient(to_right,rgba(0,0,0,0.85)_0%,rgba(0,0,0,0.45)_50%,transparent_85%)]">
          <Image
            src="/images/footer/footer-baby-hands.jpg"
            alt=""
            fill
            className="object-cover object-left opacity-80"
            sizes="(max-width: 1280px) 260px, 320px"
          />
          {/* Subtle color harmonization tint */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-sky-50/25 to-sky-50/90" />
        </div>
      </div>

      <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 lg:pl-56 xl:pl-64 pt-12 pb-8">
        {/* Main Footer Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-start">
          {/* Hospital Branding & Contact Pills */}
          <div className="min-w-0 lg:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 flex items-center justify-center rounded-xl bg-white p-1.5 shadow-sm border border-sky-200/60 shrink-0">
                <BrandLogo
                  logoUrl={logoUrl}
                  hospitalName={hospitalName}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-lg sm:text-xl text-ink tracking-tight block truncate">
                  {hospitalName}
                </span>
                <span className="text-xs font-semibold text-rose block">
                  Care Today. Healthier Tomorrow.
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-mutedInk leading-relaxed max-w-md">
              Advanced healthcare solutions with compassionate care and cutting-edge technology for a healthier tomorrow.
            </p>

            {/* Quick Contact Pills with Blue & Rose accents */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                className="inline-flex items-center gap-2 rounded-full border border-sky-200/90 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-ink shadow-2xs hover:border-rose/50 hover:text-rose transition-colors"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose/10 text-rose shrink-0">
                  <Phone className="h-3 w-3" />
                </span>
                <span>{phone}</span>
              </a>

              <a
                href={`mailto:${email}`}
                className="inline-flex items-center gap-2 rounded-full border border-sky-200/90 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-ink shadow-2xs hover:border-sky-400 hover:text-sky-700 transition-colors"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-sky-700 shrink-0">
                  <Mail className="h-3 w-3" />
                </span>
                <span>{email}</span>
              </a>

              <div className="inline-flex items-center gap-2 rounded-full border border-sky-200/90 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-ink shadow-2xs">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-purple-100 text-purple-700 shrink-0">
                  <MapPin className="h-3 w-3" />
                </span>
                <span>{shortLocation}</span>
              </div>
            </div>

            {/* Regulatory & Accreditations (Clean Trust Badges) */}
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-sky-100/90 text-sky-900 border border-sky-300/70 shadow-2xs">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-600 animate-pulse" />
                ART Reg: <span className="font-mono font-semibold">{artRegNo}</span>
              </span>
              {accreditations.map((acc, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/95 text-ink border border-rose-200/80 shadow-2xs"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-rose" />
                  {acc.name}: {acc.number}
                </span>
              ))}
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="min-w-0 lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6 sm:gap-8">
            {FOOTER_COLUMNS.map((column) => {
              const Icon = column.icon;
              return (
                <div key={column.title} className="min-w-0">
                  <div className="flex items-center gap-2 mb-3">
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 shadow-xs ${column.iconStyle}`}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <h4 className="font-bold text-sm text-ink truncate">{column.title}</h4>
                  </div>

                  <ul className="space-y-2 text-xs sm:text-sm text-mutedInk">
                    {column.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className="hover:text-sky-700 transition-colors leading-snug block"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Sub-Footer Bar */}
        <div className="mt-10 pt-6 border-t border-sky-200/70 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-mutedInk">
          <p className="flex items-center flex-wrap gap-1 text-center sm:text-left">
            <span>© {new Date().getFullYear()} {hospitalName}. All rights reserved.</span>
            <span className="inline-flex items-center gap-1">
              Committed to Your Health &amp; Happiness <Heart className="h-3.5 w-3.5 text-rose fill-rose" />
            </span>
          </p>

          <FooterSocials socialLinks={settings?.social_links} />
        </div>
      </div>
    </footer>
  );
}
