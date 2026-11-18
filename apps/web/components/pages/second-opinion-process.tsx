import React from "react";
import { CheckCircle2, FileText, MessageSquare, Microscope, CalendarCheck } from "lucide-react";

const STEPS = [
  {
    num: "1",
    icon: MessageSquare,
    title: "Request Your Review",
    description:
      "Submit your contact details using the form. Our senior clinical coordinator will call you within 24 hours to understand your history and guide report collection.",
  },
  {
    num: "2",
    icon: Microscope,
    title: "Senior Medical & Embryology Audit",
    description:
      "Our medical directors and embryologists carefully examine your previous stimulation sheets, laboratory grading notes, and ultrasound scans.",
  },
  {
    num: "3",
    icon: CalendarCheck,
    title: "Detailed 1-on-1 Consultation",
    description:
      "A comprehensive in-person or video consultation where we discuss alternative clinical pathways, answer your questions, and provide a clear roadmap.",
  },
];

const DOCUMENTS = [
  "Prior stimulation sheets & medication dosages",
  "Embryology summary (oocyte maturity & blastocyst grading)",
  "Recent hormone panels (AMH, FSH, LH, Thyroid)",
  "Semen analysis & sperm DNA fragmentation reports",
  "Pelvic ultrasound, HSG, or hysteroscopy summaries",
  "Any prior discharge summaries or surgical notes",
];

export function SecondOpinionProcess() {
  return (
    <section aria-labelledby="process-heading" className="space-y-6">
      <div>
        <span className="eyebrow block mb-1.5">How It Works</span>
        <h2
          id="process-heading"
          className="text-2xl sm:text-3xl font-bold text-ink tracking-tight"
        >
          Three Steps to Clinical Clarity
        </h2>
        <p className="mt-2 text-sm sm:text-base text-mutedInk leading-relaxed">
          We respect your time and emotional energy. Our second-opinion review is designed to be calm, structured, and completely pressure-free.
        </p>
      </div>

      {/* Step Cards with Generous Spacing */}
      <div className="space-y-3.5 pt-1">
        {STEPS.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.num}
              className="rounded-2xl border border-line/80 bg-white p-5 sm:p-6 shadow-2xs flex items-start gap-4 sm:gap-5"
            >
              <div className="flex flex-col items-center shrink-0">
                <div className="h-10 w-10 rounded-xl bg-sky/70 text-ink flex items-center justify-center font-bold text-sm">
                  <Icon className="h-5 w-5 text-ink" />
                </div>
                <span className="text-[11px] font-mono font-bold text-rose/70 mt-1.5">
                  Step {s.num}
                </span>
              </div>
              <div className="min-w-0 pt-0.5">
                <h3 className="text-base font-bold text-ink mb-1">{s.title}</h3>
                <p className="text-xs sm:text-sm text-mutedInk leading-relaxed">
                  {s.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Checklist Card */}
      <div className="rounded-2xl border border-line/80 bg-white p-6 sm:p-7 shadow-2xs">
        <div className="flex items-center gap-2.5 mb-2">
          <FileText className="h-5 w-5 text-rose shrink-0" />
          <h3 className="text-base font-bold text-ink">Helpful Records to Have Ready</h3>
        </div>
        <p className="text-xs sm:text-sm text-mutedInk mb-4 leading-relaxed">
          Having these records ready helps our specialists conduct the most accurate assessment. If you do not have all of them, don&apos;t worry—we can still begin with whatever information you currently have.
        </p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs sm:text-sm text-ink/90">
          {DOCUMENTS.map((doc) => (
            <li key={doc} className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <span className="leading-snug">{doc}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
