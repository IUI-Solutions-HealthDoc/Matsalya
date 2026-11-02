"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";

interface TreatmentItem {
  id: string;
  title: string;
  description: string;
  whoItsFor: string[];
  theme: "rose" | "sky";
  imageUrl: string;
  href: string;
}

const treatments: TreatmentItem[] = [
  {
    id: "ivf",
    title: "IVF",
    description:
      "Advanced embryology lab culture where egg and sperm meet under ideal benchtop incubator conditions.",
    whoItsFor: [
      "Blocked or damaged fallopian tubes",
      "Ovulation issues & PCOS",
      "Unexplained fertility delays",
      "Couples trying for over 12 months",
    ],
    theme: "rose",
    imageUrl:
      "https://images.pexels.com/photos/8790874/pexels-photo-8790874.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/treatments/ivf",
  },
  {
    id: "icsi",
    title: "ICSI",
    description:
      "A single healthy sperm is micro-injected directly into each mature egg using high-precision micromanipulators.",
    whoItsFor: [
      "Low sperm count or poor motility",
      "High sperm DNA fragmentation",
      "Previous low fertilization rates",
      "Surgically retrieved sperm (PESA/TESA)",
    ],
    theme: "sky",
    imageUrl:
      "https://images.pexels.com/photos/8460157/pexels-photo-8460157.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/treatments/icsi",
  },
  {
    id: "iui",
    title: "IUI",
    description:
      "A gentle, non-invasive procedure where concentrated motile sperm is placed directly in the uterus during ovulation.",
    whoItsFor: [
      "Early stage fertility support",
      "Mild male factor difficulties",
      "Cervical factor hostility",
      "Couples seeking a natural first step",
    ],
    theme: "rose",
    imageUrl:
      "https://images.pexels.com/photos/3845129/pexels-photo-3845129.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/treatments/iui",
  },
  {
    id: "evaluation",
    title: "Fertility Evaluation",
    description:
      "Complete ovarian reserve testing, 3D pelvic ultrasound scans, hormone profiles, and advanced semen analysis.",
    whoItsFor: [
      "Couples planning ahead",
      "Irregular or painful menstrual cycles",
      "Comprehensive baseline diagnosis",
      "Age 35+ looking for clear fertility metrics",
    ],
    theme: "sky",
    imageUrl:
      "https://images.pexels.com/photos/4021775/pexels-photo-4021775.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/treatments/fertility-evaluation",
  },
  {
    id: "second-opinion",
    title: "Second Opinion",
    description:
      "Thorough clinical review of previous stimulation charts, embryology lab sheets, and recurrent implantation failures.",
    whoItsFor: [
      "One or more failed IVF cycles elsewhere",
      "Recurrent early pregnancy loss",
      "Unexplained poor embryo development",
      "Seeking fresh, ethical clinical protocols",
    ],
    theme: "rose",
    imageUrl:
      "https://images.pexels.com/photos/31771715/pexels-photo-31771715.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/second-opinion",
  },
  {
    id: "counselling",
    title: "Fertility Counselling",
    description:
      "Compassionate, confidential emotional and psychological support guiding couples through every decision.",
    whoItsFor: [
      "Emotional fatigue during treatments",
      "Stress & anxiety reduction",
      "Support before starting a new cycle",
      "Private, judgment-free listening space",
    ],
    theme: "sky",
    imageUrl:
      "https://images.pexels.com/photos/4098232/pexels-photo-4098232.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/treatments/counselling",
  },
];

export function TreatmentsCarousel() {
  const [currentPage, setCurrentPage] = useState(0);
  const totalPages = Math.ceil(treatments.length / 3);

  return (
    <div>
      {/* Grid of Treatment Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {treatments.map((t) => (
          <div
            key={t.id}
            className="group relative h-[400px] rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 isolate bg-wine"
          >
            {/* Background Image with Dark Vignette Overlay */}
            <div className="absolute inset-0 z-0">
              <Image
                src={t.imageUrl}
                alt={t.title}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-700 opacity-60"
                sizes="(max-width: 768px) 100vw, 360px"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-wine/95 via-wine/60 to-transparent pointer-events-none" />
            </div>

            {/* Front Card Content */}
            <div className="absolute inset-0 z-10 p-7 flex flex-col justify-end text-white">
              <h3 className="text-2xl font-bold tracking-tight mb-2 text-white">
                {t.title}
              </h3>
              <p className="text-sm text-white/90 leading-relaxed line-clamp-3">
                {t.description}
              </p>
              <div className="mt-4 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-semibold tracking-wide">
                <span>View Treatment Details</span>
                <span className="transform group-hover:translate-x-1 transition-transform">
                  →
                </span>
              </div>
            </div>

            {/* Hover-Reveal Back Panel (Detailed Who-It's-For) */}
            <div
              className={`absolute inset-0 z-20 p-7 flex flex-col justify-between transition-transform duration-300 transform translate-y-full group-hover:translate-y-0 ${
                t.theme === "rose" ? "bg-[#FFF4F9]" : "bg-[#F3F9FE]"
              }`}
            >
              <div>
                <span
                  className={`eyebrow block mb-2 ${
                    t.theme === "rose" ? "text-rose" : "text-sky-ink"
                  }`}
                >
                  Clinical Suitability
                </span>
                <h4 className="text-xl font-bold text-ink mb-3">{t.title}</h4>
                <p className="text-xs font-semibold text-mutedInk mb-2">Who it is for:</p>
                <ul className="space-y-2 text-xs text-ink/90">
                  {t.whoItsFor.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-rose font-bold">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={t.href}
                className="inline-flex items-center justify-center rounded-full bg-rose py-2.5 px-5 text-xs font-semibold text-white hover:bg-rose-hover transition-colors shadow-sm"
              >
                Read Full {t.title} Guide →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

