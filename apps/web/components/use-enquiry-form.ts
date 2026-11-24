import { useEffect, useState } from "react";
import { useTurnstile } from "@/components/common/use-turnstile";
import { isValidName, NAME_ERROR } from "@/lib/person-name";

interface UseEnquiryFormProps {
  source?: string;
  treatmentId?: string;
  onSent?: () => void;
}

const CONSENT_UNAVAILABLE_MESSAGE =
  "Online booking is unavailable right now. Please call the clinic.";

/** Keeps only the 10 digits of an Indian mobile: removes +91, 91 or 0 in front, and anything not a digit. */
export function toMobileDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.replace(/^(?:91|0)(?=\d{10}$)/, "").slice(0, 10);
}

const MOBILE = /^[6-9]\d{9}$/; // same rules as the API
const EMAIL = /^(?!.*\.\.)[^\s@.][^\s@]*@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i; // the API checks it fully
const PHONE_ERROR = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
const EMAIL_ERROR = "Enter a valid email address, e.g. name@gmail.com.";

export type ContactField = "phone" | "email";
type FormField = "name" | ContactField;
const NAME_MISSING = "Please enter your name so our team knows who to call.";

/** Live privacy policy version the visitor is agreeing to, or null if none is published. */
async function fetchConsentVersion(): Promise<number | null> {
  try {
    const res = await fetch("/api/v1/consent-version");
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data?.version ?? null;
  } catch {
    return null;
  }
}

export function useEnquiryForm({ source = "homepage", treatmentId, onSent }: UseEnquiryFormProps) {
  const turnstile = useTurnstile(); // the human check: its ticket is sent with the request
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
  const [policyVersion, setPolicyVersion] = useState<number | null>(null);
  const [touched, setTouched] = useState({ name: false, phone: false, email: false }); // left the box at least once

  const invalid = {
    name: !formData.name.trim() ? NAME_MISSING : isValidName(formData.name) ? null : NAME_ERROR,
    phone: MOBILE.test(formData.phone) ? null : PHONE_ERROR,
    email: EMAIL.test(formData.email.trim()) ? null : EMAIL_ERROR,
  };
  // Shown once the visitor leaves the box; a full 10-digit phone is checked straight away
  const fieldErrors = {
    name: touched.name ? invalid.name : null,
    phone: touched.phone || formData.phone.length === 10 ? invalid.phone : null,
    email: touched.email ? invalid.email : null,
  };
  const touch = (field: FormField) => setTouched((prev) => ({ ...prev, [field]: true }));

  // Load the version when the form opens, so consent is for the policy the visitor could read
  useEffect(() => {
    fetchConsentVersion().then(setPolicyVersion);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Spam honeypot trap
    if (formData.honeypot) {
      return;
    }

    if (invalid.name || invalid.phone || invalid.email) {
      setTouched({ name: true, phone: true, email: true }); // show the messages under the boxes
      return;
    }

    if (!formData.consent) {
      setErrorMessage("Please accept the privacy policy to submit your consultation request.");
      return;
    }

    setLoading(true);

    try {
      const consentVersion = policyVersion ?? (await fetchConsentVersion());
      if (consentVersion === null) {
        throw new Error(CONSENT_UNAVAILABLE_MESSAGE);
      }
      setPolicyVersion(consentVersion);

      const response = await fetch("/api/v1/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "appointment_request",
          name: formData.name.trim(),
          phone: formData.phone,
          email: formData.email.trim(),
          preferred_language: formData.preferred_language,
          message: formData.message.trim() || null,
          source_page: source,
          treatment_id: treatmentId || null,
          consent_given_at: new Date().toISOString(),
          consent_policy_version: consentVersion,
          turnstile_token: turnstile.token,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (errorData?.error?.code === "consent_outdated") {
          // Policy changed while the form was open: load the new version and ask to re-agree
          setPolicyVersion(await fetchConsentVersion());
          setFormData((prev) => ({ ...prev, consent: false }));
        }
        // A 422 lists the problems; show the first one without Pydantic's "Value error, " prefix
        const invalid = Array.isArray(errorData?.detail)
          ? String(errorData.detail[0]?.msg ?? "").replace(/^Value error, /, "")
          : null;
        throw new Error(
          errorData?.error?.message || invalid || errorData?.detail || "Failed to submit request."
        );
      }

      setSubmitted(true);
      onSent?.();
    } catch (err: unknown) {
      turnstile.reset(); // a ticket works once: get a fresh one for the next try
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to connect to consultation service. Please telephone our clinic directly."
      );
    } finally {
      setLoading(false);
    }
  };

  return {
    formData,
    setFormData,
    loading,
    submitted,
    errorMessage,
    fieldErrors,
    touch,
    handleSubmit,
    turnstile,
  };
}

