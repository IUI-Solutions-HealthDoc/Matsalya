"use client";

import React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EnquiryStatusBadge } from "./enquiry-status-badge";
import { EnquiryContactCards } from "./enquiry-contact-cards";
import { useEnquiryActions } from "./use-enquiry-actions";
import { useAuth } from "@/lib/use-auth";
import { PERMISSIONS } from "@/lib/permissions";
import type { EnquiryItem } from "./types";
import { FileEdit, ShieldAlert, Lock, ChevronDown } from "lucide-react";

export type { EnquiryItem } from "./types";

interface EnquiryDetailModalProps {
  enquiry: EnquiryItem | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: (updated: EnquiryItem) => void;
}

export function EnquiryDetailModal({
  enquiry,
  isOpen,
  onClose,
  onUpdated,
}: EnquiryDetailModalProps) {
  const {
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
  } = useEnquiryActions({ enquiry, onClose, onUpdated });
  const { can } = useAuth();

  if (!enquiry) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          <div className="flex items-center gap-2.5">
            <span className="font-bold text-foreground">Enquiry: {enquiry.name}</span>
            <EnquiryStatusBadge status={status} />
          </div>
        }
        description={`Submitted on ${new Date(enquiry.created_at).toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
        })}`}
        size="lg"
      >
        <div className="space-y-5 text-sm pt-1">
          {/* Patient Contact Cards Grid */}
          <EnquiryContactCards enquiry={enquiry} />

          {/* Patient Message */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-rose" />
                Patient Message
              </span>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider bg-muted/60 px-2 py-0.5 rounded-md">
                DPDP Protected
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-muted/30 border border-border text-xs leading-relaxed text-foreground min-h-[60px] whitespace-pre-wrap">
              {enquiry.message && enquiry.message.trim() ? (
                enquiry.message
              ) : (
                <span className="text-muted-foreground italic">No free-text message provided.</span>
              )}
            </div>
          </div>

          {/* Internal Clinical Notes */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="notes"
                className="text-xs font-semibold text-foreground flex items-center gap-1.5"
              >
                <FileEdit className="h-3.5 w-3.5 text-muted-foreground" />
                Internal Follow-up Notes
              </label>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Internal clinic notes for coordination follow-ups. Not visible to patient.
            </p>
            <textarea
              id="notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Telephoned patient; consultation scheduled for Saturday with Dr."
              className="w-full rounded-xl border border-input bg-background p-3 text-xs text-foreground outline-none transition-colors focus:ring-2 focus:ring-rose/20 focus:border-rose resize-none"
            />
          </div>

          {/* Status Selection & Actions Footer */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-border">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Status:</span>
              <div className="relative">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="h-9 rounded-xl border border-input bg-background pl-3 pr-8 py-1 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-rose/20 focus:border-rose appearance-none cursor-pointer"
                >
                  <option value="new">New Lead</option>
                  <option value="contacted">Contacted</option>
                  <option value="closed">Closed</option>
                  <option value="spam">Spam</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              {can(PERMISSIONS.enquiriesErase) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs text-destructive border-destructive/20 hover:bg-destructive/10 rounded-xl"
                  onClick={() => setShowAnonymizeDialog(true)}
                >
                  <ShieldAlert className="h-3.5 w-3.5 mr-1" />
                  Anonymize Patient
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="text-xs rounded-xl px-4"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Saving..." : "Update Enquiry"}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={showAnonymizeDialog}
        onClose={() => setShowAnonymizeDialog(false)}
        onConfirm={handleAnonymize}
        title="Anonymize Patient Record?"
        description="Under the DPDP Act, personal contact details and message body will be permanently redacted. This action cannot be reversed."
        confirmLabel="Anonymize Now"
        isLoading={anonymizing}
        isDestructive={true}
      />
    </>
  );
}
