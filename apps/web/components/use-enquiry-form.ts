import { useState } from "react";

interface UseEnquiryFormProps {
  source?: string;
  treatmentId?: string;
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
          consent_policy_version: 1,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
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

