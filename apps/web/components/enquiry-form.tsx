"use client";

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { FieldHint, fieldBorder } from "@/components/common/field-hint";
import { EnquirySuccessView } from "./enquiry-success-view";
import { ContactFields } from "./enquiry-contact-fields";
import { useEnquiryForm } from "./use-enquiry-form";

interface EnquiryFormProps {
  source?: string;
  treatmentId?: string;
  className?: string;
  compact?: boolean;
  onSent?: () => void; // called after a request is saved
}

export function EnquiryForm({
  source = "homepage",
  treatmentId,
  className = "",
  compact = false,
  onSent,
}: EnquiryFormProps) {
  const {
    formData,
    setFormData,
    loading,
    submitted,
    errorMessage,
    fieldErrors,
    touch,
    handleSubmit,
    turnstile,
  } = useEnquiryForm({ source, treatmentId, onSent });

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
    <form
      onSubmit={handleSubmit}
      className={cn("space-y-4", compact && "space-y-2.5", className)}
      noValidate
    >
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
        <label
          htmlFor="name"
          className={cn(
            "font-semibold text-ink flex items-center gap-1",
            compact ? "text-xs" : "text-sm"
          )}
        >
          Your Name <span className="text-rose font-bold" aria-hidden="true">*</span>
        </label>
        <input
          id="name"
          type="text"
          required
          autoComplete="name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          onBlur={() => touch("name")}
          aria-invalid={fieldErrors.name !== null}
          aria-describedby="name-hint"
          className={cn(
            "w-full rounded-xl border bg-white text-sm text-ink outline-none transition",
            fieldBorder(fieldErrors.name),
            compact ? "px-3 py-2 text-xs sm:text-sm" : "px-3.5 py-3"
          )}
          placeholder="e.g. Priya Sharma"
        />
        {/* Shown once the visitor leaves the box; it goes away as soon as the name is fixed */}
        <FieldHint id="name-hint" error={fieldErrors.name} />
      </div>

      <ContactFields
        phone={formData.phone}
        email={formData.email}
        errors={fieldErrors}
        onChange={(field, value) => setFormData((prev) => ({ ...prev, [field]: value }))}
        onLeave={touch}
        compact={compact}
      />

      <div className="space-y-1">
        <label
          htmlFor="lang"
          className={cn("font-semibold text-ink", compact ? "text-xs" : "text-sm")}
        >
          Preferred language{" "}
          <span className={cn("font-normal text-mutedInk", compact ? "text-[11px]" : "text-xs")}>
            (optional)
          </span>
        </label>
        <select
          id="lang"
          value={formData.preferred_language}
          onChange={(e) => setFormData({ ...formData, preferred_language: e.target.value })}
          className={cn(
            "w-full rounded-xl border border-line bg-white text-sm text-ink outline-none transition focus:border-rose focus:ring-2 focus:ring-blush-2",
            compact ? "px-3 py-2 text-xs sm:text-sm" : "px-3.5 py-3"
          )}
        >
          <option value="English">English</option>
          <option value="Hindi">Hindi</option>
        </select>
      </div>

      <div className="space-y-1">
        <label
          htmlFor="msg"
          className={cn("font-semibold text-ink", compact ? "text-xs" : "text-sm")}
        >
          Message{" "}
          <span className={cn("font-normal text-mutedInk", compact ? "text-[11px]" : "text-xs")}>
            (optional)
          </span>
        </label>
        <textarea
          id="msg"
          rows={compact ? 2 : 3}
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          className={cn(
            "w-full rounded-xl border border-line bg-white text-sm text-ink outline-none transition focus:border-rose focus:ring-2 focus:ring-blush-2 resize-none",
            compact ? "px-3 py-1.5 text-xs sm:text-sm" : "px-3.5 py-3"
          )}
          placeholder="How can our clinical team help you?"
        />
        {!compact ? (
          <p className="text-xs text-mutedInk">
            Please do not include sensitive medical history here. We will discuss your health privately in consultation.
          </p>
        ) : (
          <p className="text-[11px] text-mutedInk leading-tight">
            Do not include sensitive medical history here.
          </p>
        )}
      </div>

      <div className={cn("flex items-start gap-2 pt-0.5", !compact && "gap-2.5 pt-1")}>
        <input
          type="checkbox"
          id="consent"
          checked={formData.consent}
          onChange={(e) => setFormData({ ...formData, consent: e.target.checked })}
          className="mt-0.5 h-3.5 w-3.5 rounded border-line text-rose focus:ring-rose accent-rose cursor-pointer"
        />
        <label
          htmlFor="consent"
          className={cn(
            "text-mutedInk leading-snug cursor-pointer",
            compact ? "text-[11px]" : "text-xs"
          )}
        >
          I agree to be contacted by hospital staff regarding my consultation request and accept the{" "}
          <Link href="/privacy-policy" className="text-rose underline hover:text-rose-hover">
            Privacy Policy
          </Link>
          .
        </label>
      </div>

      {errorMessage && (
        <div className="rounded-xl bg-blush p-2.5 text-xs font-semibold text-rose border border-blush-2">
          {errorMessage}
        </div>
      )}

      {/* The human check: usually invisible; a tick box appears only if Cloudflare is unsure */}
      {turnstile.widget}

      <button
        type="submit"
        disabled={loading || !turnstile.ready}
        className={cn(
          "w-full rounded-full bg-rose font-semibold text-white shadow-sm hover:bg-rose-hover transition-colors disabled:opacity-50 tracking-wide cursor-pointer",
          compact ? "py-2.5 px-4 text-xs sm:text-sm" : "py-3.5 px-6 text-sm"
        )}
      >
        {!turnstile.ready ? "Checking..." : loading ? "Submitting Request..." : "Book Your Consultation"}
      </button>
    </form>
  );
}
