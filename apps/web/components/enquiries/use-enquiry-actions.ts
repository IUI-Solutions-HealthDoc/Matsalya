import { useState, useEffect } from "react";
import { authFetch } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import type { EnquiryItem } from "./types";

interface UseEnquiryActionsProps {
  enquiry: EnquiryItem | null;
  onClose: () => void;
  onUpdated: (updated: EnquiryItem) => void;
}

export function useEnquiryActions({
  enquiry,
  onClose,
  onUpdated,
}: UseEnquiryActionsProps) {
  const { toast } = useToast();
  const [status, setStatus] = useState(enquiry?.status || "new");
  const [notes, setNotes] = useState(enquiry?.notes || "");
  const [saving, setSaving] = useState(false);
  const [showAnonymizeDialog, setShowAnonymizeDialog] = useState(false);
  const [anonymizing, setAnonymizing] = useState(false);

  useEffect(() => {
    if (enquiry) {
      setStatus(enquiry.status);
      setNotes(enquiry.notes || "");
    }
  }, [enquiry]);

  const handleSave = async () => {
    if (!enquiry) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/v1/enquiries/${enquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notes }),
      });
      if (res.ok) {
        const json = await res.json();
        onUpdated(json.data);
        const statusLabel =
          status === "new"
            ? "New Lead"
            : status.charAt(0).toUpperCase() + status.slice(1);
        toast({
          title: "Enquiry Updated",
          description: `Updated ${enquiry.name}'s enquiry status to ${statusLabel}.`,
          variant: "success",
        });
        onClose();
      } else {
        toast({
          title: "Update Failed",
          description: "Could not save enquiry changes. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAnonymize = async () => {
    if (!enquiry) return;
    setAnonymizing(true);
    try {
      const res = await authFetch(`/api/v1/enquiries/${enquiry.id}/anonymize`, {
        method: "POST",
      });
      if (res.ok) {
        const json = await res.json();
        onUpdated(json.data);
        setShowAnonymizeDialog(false);
        toast({
          title: "Patient Record Anonymized",
          description: "Patient personal contact details and message have been redacted.",
          variant: "default",
        });
        onClose();
      } else {
        toast({
          title: "Anonymization Failed",
          description: "Could not redact patient record. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setAnonymizing(false);
    }
  };

  return {
    status,
    setStatus,
    notes,
    setNotes,
    saving,
    showAnonymizeDialog,
    setShowAnonymizeDialog,
    anonymizing,
    handleSave,
    handleAnonymize,
  };
}

