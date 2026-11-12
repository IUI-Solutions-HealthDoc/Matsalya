import { useEffect, useState } from "react";

interface UseEnquiryFormProps {
  source?: string;
  treatmentId?: string;
}

const CONSENT_UNAVAILABLE_MESSAGE =
  "Online booking is unavailable right now. Please call the clinic.";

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

export function useEnquiryForm({ source = "homepage", treatmentId }: UseEnquiryFormProps) {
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

    if (!formData.name.trim() || !formData.phone.trim()) {
      setErrorMessage("Please provide both your name and phone number so our team can reach you.");
      return;
    }

    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setErrorMessage("Please enter a valid email address, or leave it blank.");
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
          phone: formData.phone.trim(),
          email: formData.email.trim() || null,
          preferred_language: formData.preferred_language,
          message: formData.message.trim() || null,
          source_page: source,
          treatment_id: treatmentId || null,
          consent_given_at: new Date().toISOString(),
          consent_policy_version: consentVersion,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (errorData?.error?.code === "consent_outdated") {
          // Policy changed while the form was open: load the new version and ask to re-agree
          setPolicyVersion(await fetchConsentVersion());
          setFormData((prev) => ({ ...prev, consent: false }));
        }
        throw new Error(
          errorData?.error?.message || errorData?.detail || "Failed to submit request."
        );
      }

      setSubmitted(true);
    } catch (err: unknown) {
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
    handleSubmit,
  };
}

