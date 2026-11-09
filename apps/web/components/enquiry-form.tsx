"use client";

import React from "react";
import Link from "next/link";
import { EnquirySuccessView } from "./enquiry-success-view";
import { useEnquiryForm } from "./use-enquiry-form";

interface EnquiryFormProps {
  source?: string;
  treatmentId?: string;
  className?: string;
}

export function EnquiryForm({
  source = "homepage",
  treatmentId,
  className = "",
}: EnquiryFormProps) {
  const {
    formData,
    setFormData,
    loading,
    submitted,
    errorMessage,
    handleSubmit,
  } = useEnquiryForm({ source, treatmentId });

  if (submitted) {
    return (
      <EnquirySuccessView
        name={formData.name}
        phone={formData.phone}
        email={formData.email.trim()}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className={`space-y-4 ${className}`} noValidate>
      {/* Honeypot anti-spam field (hidden) */}
      <input
        type="text"
        name="website"
        className="hidden"
        value={formData.honeypot}
        onChange={(e) => setFormData({ ...formData, honeypot: e.target.value })}
        tabIndex={-1}
        autoComplete="off"
      />

      <div className="space-y-1">
        <label htmlFor="name" className="text-sm font-semibold text-ink flex items-center gap-1">
          Your Name <span className="text-rose font-bold" aria-hidden="true">*</span>
        </label>
        <input
          id="name"
          type="text"
          required
          autoComplete="name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-ink outline-none transition focus:border-rose focus:ring-2 focus:ring-blush-2"
          placeholder="e.g. Priya Sharma"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label htmlFor="phone" className="text-sm font-semibold text-ink flex items-center gap-1">
            Phone Number <span className="text-rose font-bold" aria-hidden="true">*</span>
          </label>
          <input
            id="phone"
            type="tel"
            required
            autoComplete="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-ink outline-none transition focus:border-rose focus:ring-2 focus:ring-blush-2"
            placeholder="+91 98765 00000"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="email" className="text-sm font-semibold text-ink flex items-center gap-1">
            Email Address <span className="text-xs font-normal text-mutedInk">(optional)</span>
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-ink outline-none transition focus:border-rose focus:ring-2 focus:ring-blush-2"
            placeholder="you@example.com"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="lang" className="text-sm font-semibold text-ink">
          Preferred language <span className="text-xs font-normal text-mutedInk">(optional)</span>
        </label>
        <select
          id="lang"
          value={formData.preferred_language}
          onChange={(e) => setFormData({ ...formData, preferred_language: e.target.value })}
          className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-ink outline-none transition focus:border-rose focus:ring-2 focus:ring-blush-2"
        >
          <option value="English">English</option>
          <option value="Hindi">Hindi</option>
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="msg" className="text-sm font-semibold text-ink">
          Message <span className="text-xs font-normal text-mutedInk">(optional)</span>
        </label>
        <textarea
          id="msg"
          rows={3}
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-ink outline-none transition focus:border-rose focus:ring-2 focus:ring-blush-2"
          placeholder="How can our clinical team help you?"
        />
        <p className="text-xs text-mutedInk">
          Please do not include sensitive medical history here. We will discuss your health privately in consultation.
        </p>
      </div>

      <div className="flex items-start gap-2.5 pt-1">
        <input
          type="checkbox"
          id="consent"
          checked={formData.consent}
          onChange={(e) => setFormData({ ...formData, consent: e.target.checked })}
          className="mt-1 h-4 w-4 rounded border-line text-rose focus:ring-rose accent-rose cursor-pointer"
        />
        <label htmlFor="consent" className="text-xs text-mutedInk leading-relaxed cursor-pointer">
          I agree to be contacted by hospital staff regarding my consultation request and accept the{" "}
          <Link href="/privacy-policy" className="text-rose underline hover:text-rose-hover">
            Privacy Policy
          </Link>
          .
        </label>
      </div>

      {errorMessage && (
        <div className="rounded-xl bg-blush p-3 text-xs font-semibold text-rose border border-blush-2">
          {errorMessage}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-rose py-3.5 px-6 font-semibold text-white shadow-sm hover:bg-rose-hover transition-colors disabled:opacity-50 text-sm tracking-wide cursor-pointer"
      >
        {loading ? "Submitting Request..." : "Book Your Consultation"}
      </button>
    </form>
  );
}
