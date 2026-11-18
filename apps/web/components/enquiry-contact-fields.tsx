"use client";

import { cn } from "@/lib/utils";
import { toMobileDigits, type ContactField } from "./use-enquiry-form";

interface ContactFieldsProps {
  phone: string;
  email: string;
  errors: Record<ContactField, string | null>;
  onChange: (field: ContactField, value: string) => void;
  onLeave: (field: ContactField) => void;
  compact?: boolean;
}

const box = "rounded-xl border bg-white transition";
const boxState = (error: string | null) =>
  error
    ? "border-destructive focus-within:ring-2 focus-within:ring-destructive/20"
    : "border-line focus-within:border-rose focus-within:ring-2 focus-within:ring-blush-2";

/** Phone (Indian mobile, +91 shown) and email, each with its own message once the visitor leaves the box. */
export function ContactFields({
  phone,
  email,
  errors,
  onChange,
  onLeave,
  compact = false,
}: ContactFieldsProps) {
  return (
    <div className={cn("grid grid-cols-1 md:grid-cols-2", compact ? "gap-2.5" : "gap-4")}>
      <div className="min-w-0 space-y-1">
        <label
          htmlFor="phone"
          className={cn("flex items-center gap-1 font-semibold text-ink", compact ? "text-xs" : "text-sm")}
        >
          Phone Number <span className="font-bold text-rose" aria-hidden="true">*</span>
        </label>
        {/* Digits only, at most 10; a pasted +91 or 0 is removed */}
        <div className={cn("flex", box, boxState(errors.phone))}>
          <span
            className={cn(
              "flex items-center border-r border-line text-mutedInk",
              compact ? "px-2.5 text-xs" : "px-3 text-sm"
            )}
            aria-hidden="true"
          >
            +91
          </span>
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            required
            autoComplete="tel-national"
            value={phone}
            onChange={(e) => onChange("phone", toMobileDigits(e.target.value))}
            onBlur={() => onLeave("phone")}
            aria-invalid={errors.phone !== null}
            aria-describedby="phone-hint"
            className={cn(
              "w-full min-w-0 rounded-r-xl bg-transparent text-sm text-ink outline-none",
              compact ? "px-3 py-2 text-xs sm:text-sm" : "px-3.5 py-3"
            )}
            placeholder="98765 43210"
          />
        </div>
        {(!compact || errors.phone) && (
          <Hint id="phone-hint" error={errors.phone}>
            10-digit mobile number
          </Hint>
        )}
      </div>

      <div className="min-w-0 space-y-1">
        <label
          htmlFor="email"
          className={cn("flex items-center gap-1 font-semibold text-ink", compact ? "text-xs" : "text-sm")}
        >
          Email Address <span className="font-bold text-rose" aria-hidden="true">*</span>
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => onChange("email", e.target.value)}
          onBlur={() => onLeave("email")}
          aria-invalid={errors.email !== null}
          aria-describedby="email-hint"
          className={cn(
            "w-full text-sm text-ink outline-none",
            box,
            boxState(errors.email),
            compact ? "px-3 py-2 text-xs sm:text-sm" : "px-3.5 py-3"
          )}
          placeholder="you@example.com"
        />
        {(!compact || errors.email) && (
          <Hint id="email-hint" error={errors.email}>
            We&apos;ll send you a note once we receive your request
          </Hint>
        )}
      </div>
    </div>
  );
}

/** A grey hint under the box, replaced by the error in red when there is one. */
function Hint({ id, error, children }: { id: string; error: string | null; children: React.ReactNode }) {
  return (
    <p id={id} aria-live="polite" className={cn("text-xs", error ? "font-medium text-destructive" : "text-mutedInk")}>
      {error ?? children}
    </p>
  );
}
