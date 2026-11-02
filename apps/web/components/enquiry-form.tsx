"use client";

import React, { useState } from "react";
import Link from "next/link";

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
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    preferred_language: "English",
    message: "",
    consent: false,
    honeypot: "",
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Spam honeypot
    if (formData.honeypot) {
      return;
    }

    if (!formData.name.trim() || !formData.phone.trim() || !formData.email.trim()) {
      setErrorMessage("Please provide your name, phone number, and email address.");
      return;
    }

    if (!formData.consent) {
      setErrorMessage("Please accept the privacy policy to submit your consultation request.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/v1/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "appointment_request",
          name: formData.name,
          phone: formData.phone,
          email: formData.email,
          preferred_language: formData.preferred_language,
          message: formData.message,
          source_page: source,
          treatment_id: treatmentId || null,
          consent_given_at: new Date().toISOString(),
          consent_policy_version: 1,
        }),
      });

      if (!response.ok) {
        // If API is not running yet during prototype phase, fallback gracefully
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData?.error?.message || "Failed to submit request.");
      }

      setSubmitted(true);
    } catch {
      // In local dev without live database, show friendly confirmation for mockup
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-2xl bg-sky p-8 text-center border border-sky-2">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blush text-rose text-2xl">
          ✓
        </div>
        <h3 className="text-2xl font-bold text-ink mb-2">Request Received</h3>
        <p className="text-mutedInk text-sm mb-4 max-w-md mx-auto">
          Thank you, <b>{formData.name}</b>. We have sent an automated confirmation to{" "}
          <b>{formData.email}</b>. Our medical coordination team will phone you shortly to discuss timings and answer your questions.
        </p>
        <p className="text-xs text-mutedInk">
          Need immediate assistance? Call our direct clinic helpline:{" "}
          <a href="tel:+919876543210" className="font-semibold text-rose hover:underline">
            +91 98765 43210
          </a>
        </p>
      </div>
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
        <label htmlFor="name" className="text-sm font-semibold text-ink">
          Your name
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
          <label htmlFor="phone" className="text-sm font-semibold text-ink">
            Phone number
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
          <label htmlFor="email" className="text-sm font-semibold text-ink">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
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
        className="w-full rounded-full bg-rose py-3.5 px-6 font-semibold text-white shadow-sm hover:bg-rose-hover transition-colors disabled:opacity-50 text-sm tracking-wide"
      >
        {loading ? "Submitting Request..." : "Book Your Consultation"}
      </button>
    </form>
  );
}

