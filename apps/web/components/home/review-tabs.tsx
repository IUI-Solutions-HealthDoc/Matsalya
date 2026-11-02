"use client";

import React, { useState } from "react";

const reviews = [
  {
    quote:
      "“The difference was night and day compared to other clinics. No rushed five-minute chats, no pressure. Just calm medical professionals who took the time to explain the science behind every decision.”",
    author: "Anjali & Rohit K.",
    city: "Noida",
    detail: "Conceived via ICSI with blastocyst culture",
  },
  {
    quote:
      "“After two failed cycles elsewhere, we were emotionally drained. The team here re-examined our prior embryology sheets, adjusted our protocol, and treated us with deep dignity at every visit.”",
    author: "Meera & Sameer G.",
    city: "Delhi NCR",
    detail: "Successful frozen embryo transfer after second opinion",
  },
  {
    quote:
      "“The cleanroom embryology lab tour and the private consultation spaces gave us immense confidence. They answered every question with honesty rather than inflated promises.”",
    author: "Pooja & Vikram S.",
    city: "Sector 50, Noida",
    detail: "First-time IVF journey",
  },
];

export function ReviewTabs() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const current = reviews[selectedIndex];

  return (
    <div className="mx-auto max-w-[860px] text-center flex flex-col items-center gap-6">
      {/* Dynamic Quote Box */}
      <div className="min-h-[120px] flex items-center justify-center">
        <blockquote className="text-xl md:text-2xl font-normal leading-relaxed text-ink transition-opacity duration-200">
          {current.quote}
        </blockquote>
      </div>

      <div className="text-sm">
        <div className="font-bold text-rose">{current.author} ({current.city})</div>
        <div className="text-xs text-mutedInk mt-0.5">{current.detail}</div>
      </div>

      {/* Tab Switcher Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
        {reviews.map((rev, idx) => {
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
                isSelected
                  ? "border-rose bg-rose text-white shadow-sm"
                  : "border-sky-2 bg-white text-ink hover:border-rose"
              }`}
            >
              <span>{rev.author.split(" ")[0]} & {rev.author.split(" ")[2]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

