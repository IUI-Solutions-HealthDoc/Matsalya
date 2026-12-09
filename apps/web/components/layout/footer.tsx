import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Stethoscope, Building2, Handshake, Phone, Mail, MapPin, Heart } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { FooterSocials } from "@/components/layout/footer-socials";
import { SITE, formatPhoneHref } from "@/lib/site";
import type { SiteSettingsData } from "@/components/settings/types";

const FOOTER_COLUMNS = [
  {
    title: "Treatments",
    icon: Stethoscope,
    badgeStyle: "bg-pink-100/80 text-pink-600",
    linkHover: "hover:text-pink-600",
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
    badgeStyle: "bg-sky-100 text-sky-600",
    linkHover: "hover:text-sky-700",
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
    badgeStyle: "bg-purple-100 text-purple-600",
    linkHover: "hover:text-purple-700",
    links: [
      { href: "/contact", label: "Book Consultation" },
      { href: "/privacy-policy", label: "Privacy & Data Policy" },
      { href: "/terms", label: "Terms of Service" },
    ],
  },
];

const DEFAULT_ACCREDITATIONS = [
  { name: "National ART Act Registered", number: "UP/ART/2023/084H1" },
  { name: "ISAR Quality Standards", number: "ISAR-2024-06" },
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
  const accreditations =
    settings?.accreditations && settings.accreditations.length > 0
      ? settings.accreditations
      : DEFAULT_ACCREDITATIONS;

  return (
    <footer className="relative bg-gradient-to-b from-rose-50/40 via-[#fcfafb] to-sky-50/50 text-slate-800 overflow-x-clip border-t-0">
      {/* Top S-Curve Wave Transition: Overlaps the last section, blending only theme pink and sky blue with no hard line or flat fill */}
      <div className="relative -mt-6 sm:-mt-8 lg:-mt-10 w-full overflow-hidden leading-none pointer-events-none select-none z-20">
        <svg
          viewBox="0 0 1440 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-7 sm:h-9 lg:h-11"
          preserveAspectRatio="none"
        >
          <defs>
            {/* S-Curve Gradient Stroke: Pure Theme Pink -> Sky Blue (No purple) */}
            <linearGradient id="footer-top-s-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#db2777" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.65" />
            </linearGradient>
            <linearGradient id="footer-top-s-lit" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f43f8e" />
              <stop offset="50%" stopColor="#fde7f0" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient id="footer-wave-beam" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="black" />
              <stop offset="38%" stopColor="white" stopOpacity="0.35" />
              <stop offset="50%" stopColor="white" stopOpacity="1" />
              <stop offset="62%" stopColor="white" stopOpacity="0.35" />
              <stop offset="100%" stopColor="black" />
            </linearGradient>
            <mask id="footer-wave-mask">
              <rect x="-380" y="0" width="380" height="48" fill="url(#footer-wave-beam)">
                <animate attributeName="x" values="-380;1440" dur="4.6s" repeatCount="indefinite" />
              </rect>
            </mask>
          </defs>

          {/* Soft ambient glow stroke */}
          <path
            d="M 0,18 C 260,8 500,16 720,30 C 940,44 1180,34 1440,14"
            stroke="url(#footer-top-s-stroke)"
            strokeWidth="4"
            strokeOpacity="0.14"
            className="blur-[2px]"
          />

          {/* Pure crisp S-curve line stroke */}
          <path
            d="M 0,18 C 260,8 500,16 720,30 C 940,44 1180,34 1440,14"
            stroke="url(#footer-top-s-stroke)"
            strokeWidth="2"
            className="animate-wave-breathe"
          />

          {/* Masked whisper-soft halo around the passing shimmer */}
          <path
            d="M 0,18 C 260,8 500,16 720,30 C 940,44 1180,34 1440,14"
            stroke="url(#footer-top-s-lit)"
            strokeWidth="4"
            strokeOpacity="0.45"
            mask="url(#footer-wave-mask)"
            className="blur-[2px] wave-shimmer-layer"
          />

          {/* Masked crisp razor-thin shimmer highlight */}
          <path
            d="M 0,18 C 260,8 500,16 720,30 C 940,44 1180,34 1440,14"
            stroke="url(#footer-top-s-lit)"
            strokeWidth="2"
            mask="url(#footer-wave-mask)"
            className="wave-shimmer-layer"
          />
        </svg>
      </div>

      {/* Decorative Pastel Ambient Orbs (Strictly clipped within footer boundary to prevent document overflow) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-[24rem] h-[24rem] rounded-full bg-gradient-to-br from-sky-200/35 via-sky-100/15 to-transparent blur-3xl" />
        <div className="absolute bottom-0 left-0 -ml-20 w-[24rem] h-[24rem] rounded-full bg-gradient-to-tr from-rose-200/30 via-rose-100/15 to-transparent blur-3xl" />

        {/* Bottom-right sweeping organic wave curve matching reference design */}
        <div className="absolute right-0 bottom-0 w-[420px] h-[180px] select-none opacity-40 hidden sm:block">
          <svg viewBox="0 0 420 180" fill="none" className="w-full h-full" preserveAspectRatio="none">
            <path d="M 0,180 C 140,120 280,100 420,40 L 420,180 Z" fill="url(#footer-bottom-sky-wave)" />
            <defs>
              <linearGradient id="footer-bottom-sky-wave" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#c7d2fe" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.5" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      {/* Left Emotive Maternity Photo Accent: Seamlessly feathered with zero harsh cuts */}
      <div className="absolute left-0 top-12 sm:top-16 bottom-2 w-[240px] lg:w-[290px] xl:w-[330px] hidden lg:block pointer-events-none select-none overflow-hidden">
        {/* Soft Rose Ambient Glow */}
        <div className="absolute -left-12 top-1/2 -translate-y-1/2 h-80 w-80 rounded-full bg-gradient-to-tr from-rose-300/35 via-rose-200/20 to-transparent blur-3xl" />

        {/* The Photo dissolving naturally in all directions without any cuts */}
        <div className="relative h-full w-full [mask-image:radial-gradient(ellipse_95%_75%_at_15%_55%,black_20%,rgba(0,0,0,0.35)_55%,transparent_85%)]">
          <Image
            src="/images/footer/footer-baby-hands.jpg"
            alt=""
            fill
            className="object-cover object-left opacity-75"
            sizes="(max-width: 1280px) 290px, 330px"
          />
          {/* Subtle warm pink tint harmonizing with maternity theme */}
          <div className="absolute inset-0 bg-gradient-to-r from-rose-200/20 via-rose-100/30 to-rose-50/80 mix-blend-multiply" />
          {/* Top soft feather gradient to completely prevent any horizontal cut */}
          <div className="absolute top-0 left-0 right-0 h-28 bg-gradient-to-b from-[#fcfafb] via-[#fcfafb]/80 to-transparent pointer-events-none" />
          {/* Bottom soft feather gradient */}
          <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-[#fcfafb] to-transparent pointer-events-none" />
        </div>
      </div>

      <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 lg:pl-56 xl:pl-64 pt-6 sm:pt-8 pb-3 sm:pb-4">
        {/* Main Footer Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Hospital Branding & Contact Details */}
          <div className="min-w-0 lg:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 flex items-center justify-center rounded-xl bg-white p-1.5 shadow-xs border border-pink-100/80 shrink-0">
                <BrandLogo
                  logoUrl={logoUrl}
                  hospitalName={hospitalName}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-lg sm:text-xl text-slate-800 tracking-tight block truncate">
                  {hospitalName}
                </span>
                <span className="text-xs font-semibold text-pink-600 block">
                  Care Today. Healthier Tomorrow.
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed max-w-md">
              Advanced healthcare solutions with compassionate care and cutting-edge technology for a healthier tomorrow.
            </p>

            {/* Quick Contact Information */}
            <div className="space-y-1.5 pt-0.5 text-xs sm:text-[13px]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <a
                  href={formatPhoneHref(phone)}
                  className="inline-flex items-center gap-1.5 font-semibold text-pink-600 hover:text-pink-700 transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-pink-600 shrink-0" />
                  <span>{phone}</span>
                </a>

                <span className="hidden sm:inline text-slate-300 select-none">•</span>

                <a
                  href={`mailto:${email}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-sky-900 hover:text-sky-700 transition-colors"
                >
                  <Mail className="h-3.5 w-3.5 text-sky-800 shrink-0" />
                  <span>{email}</span>
                </a>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-pink-500 shrink-0" />
                <span>{address}</span>
              </div>
            </div>

            {/* Regulatory & Accreditations (Bulleted lines matching reference) */}
            <div className="pt-2 space-y-1 text-xs">
              <p className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-950 shrink-0" />
                <span className="font-bold text-sky-950">ART Registration No:</span>
                <span className="font-mono font-medium text-slate-800">{artRegNo}</span>
              </p>
              {accreditations.map((acc, i) => (
                <p key={i} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-950 shrink-0" />
                  <span className="font-bold text-sky-950">{acc.name}:</span>
                  <span className="font-mono font-semibold text-pink-600">{acc.number}</span>
                </p>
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
                      className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 ${column.badgeStyle}`}
                      aria-hidden="true"
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <h4 className="font-bold text-sm text-slate-800 tracking-tight truncate">{column.title}</h4>
                  </div>

                  <ul className="space-y-2 text-xs sm:text-[13px] text-slate-600">
                    {column.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className={`${column.linkHover} transition-colors leading-snug block truncate`}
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
        <div className="mt-5 pt-3.5 border-t border-pink-100/60 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 text-xs text-slate-500">
          <p className="flex items-center flex-wrap gap-1 text-center sm:text-left justify-center sm:justify-start">
            <span>© {new Date().getFullYear()} {hospitalName}. All rights reserved.</span>
            <span className="inline-flex items-center gap-1">
              Committed to Your Health &amp; Happiness
              <Heart className="h-3 w-3 text-pink-600 fill-pink-600 inline ml-0.5 shrink-0" />
            </span>
          </p>

          <FooterSocials socialLinks={settings?.social_links} />
        </div>
      </div>
    </footer>
  );
}
