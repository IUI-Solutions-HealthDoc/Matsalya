"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";

const journeys = [
  {
    tabLabel: "Just starting out",
    title: "Start with the basics",
    description:
      "A relaxed first conversation where we listen, answer your questions, and explain the options that may suit you. No pressure, no obligation.",
    ctaText: "Book Your Consultation",
    ctaHref: "#book",
    imageUrl:
      "https://images.pexels.com/photos/6248749/pexels-photo-6248749.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    tabLabel: "Tried before",
    title: "A fresh pair of eyes",
    description:
      "A calm, unhurried second opinion after a cycle that did not work out, or after recurrent loss, so you can clearly understand what comes next.",
    ctaText: "Ask about a second opinion",
    ctaHref: "/second-opinion",
    imageUrl:
      "https://images.pexels.com/photos/31771715/pexels-photo-31771715.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    tabLabel: "Want to understand IVF",
    title: "IVF, in plain words",
    description:
      "Eggs and sperm meet in an advanced embryology laboratory, and the resulting blastocyst is gently placed in the womb. We have mapped out the entire process step by step.",
    ctaText: "Read about IVF steps",
    ctaHref: "#ivf",
    imageUrl:
      "https://images.pexels.com/photos/8790874/pexels-photo-8790874.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
  {
    tabLabel: "Ready to talk",
    title: "No pressure, just a call",
    description:
      "Leave your name, phone, and email and our hospital team will phone to confirm your consultation slot. Nothing is booked until we have spoken directly.",
    ctaText: "Request a Call Back",
    ctaHref: "#book",
    imageUrl:
      "https://images.pexels.com/photos/5711635/pexels-photo-5711635.jpeg?auto=compress&cs=tinysrgb&w=900",
  },
];

export function JourneyChooser() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const current = journeys[selectedIndex];

  return (
    <div className="mx-auto max-w-[960px]">
      {/* Tab Navigation Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 mb-10">
        {journeys.map((j, idx) => {
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={j.tabLabel}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`flex items-center gap-2.5 rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
                isSelected
                  ? "border-rose bg-rose text-white shadow-sm"
                  : "border-sky-2 bg-white text-ink hover:border-rose"
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  isSelected ? "bg-white text-rose" : "bg-blush text-rose"
                }`}
              >
                {idx + 1}
              </span>
              <span>{j.tabLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Journey Display Box */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center border-t border-sky-2 pt-8">
        <div>
          <h3 className="text-2xl md:text-3xl font-bold text-ink mb-3 tracking-tight">
            {current.title}
          </h3>
          <p className="text-mutedInk text-base leading-relaxed mb-6 min-h-[70px]">
            {current.description}
          </p>
          <Link
            href={current.ctaHref}
            className="inline-flex items-center gap-2 font-bold text-sm text-rose hover:text-rose-hover hover:gap-3 transition-all"
          >
            <span>{current.ctaText}</span>
            <span>→</span>
          </Link>
        </div>

        {/* Photo Container */}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-sky-2 shadow-sm">
          <Image
            src={current.imageUrl}
            alt={current.title}
            fill
            className="object-cover transition-opacity duration-300"
            sizes="(max-width: 768px) 100vw, 450px"
          />
        </div>
      </div>
    </div>
  );
}

