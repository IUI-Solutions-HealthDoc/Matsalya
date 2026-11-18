import React from "react";
import { RotateCcw, Microscope, HelpCircle, ShieldAlert } from "lucide-react";

interface ReasonItem {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}

const REASONS: ReasonItem[] = [
  {
    icon: RotateCcw,
    title: "Prior IVF or IUI Failures",
    description:
      "If you have experienced one or more unsuccessful embryo transfers, a fresh audit of endometrial timing, stimulation curves, and protocol selection can uncover actionable adjustments.",
  },
  {
    icon: Microscope,
    title: "Embryo Development Concerns",
    description:
      "When fertilisation rates, egg maturity, or Day 5 blastocyst formation fall below expected benchmarks, our embryology director reviews the laboratory parameters.",
  },
  {
    icon: HelpCircle,
    title: "Unexplained Infertility",
    description:
      "When standard diagnostic tests show no clear obstacle, advanced investigations—such as sperm DNA fragmentation or uterine cavity assessment—can provide definitive answers.",
  },
  {
    icon: ShieldAlert,
    title: "Questioning Add-on Treatments",
    description:
      "Before committing to expensive or invasive add-ons (PGT-A, ERA, PRP), get an independent, evidence-based clinical opinion on whether they are truly indicated for you.",
  },
];

export function SecondOpinionReasons() {
  return (
    <section aria-labelledby="reasons-heading" className="space-y-5">
      <div>
        <span className="eyebrow block mb-1.5">Clinical Indicators</span>
        <h2
          id="reasons-heading"
          className="text-2xl sm:text-3xl font-bold text-ink tracking-tight"
        >
          When to Consider a Second Opinion
        </h2>
        <p className="mt-2 text-sm sm:text-base text-mutedInk leading-relaxed">
          Fertility care is a deeply personal journey. A fresh, unbiased assessment from senior specialists helps you move forward with clarity, confidence, and reassurance.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        {REASONS.map((reason) => {
          const Icon = reason.icon;
          return (
            <div
              key={reason.title}
              className="rounded-2xl border border-line/80 bg-white p-5 sm:p-6 shadow-2xs hover:border-rose/30 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="h-10 w-10 rounded-xl bg-rose/10 text-rose flex items-center justify-center mb-3.5">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-ink mb-1.5">{reason.title}</h3>
                <p className="text-xs sm:text-sm text-mutedInk leading-relaxed">
                  {reason.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
