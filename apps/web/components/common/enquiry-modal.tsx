"use client";

import type { ReactNode } from "react";
import { EnquiryForm } from "@/components/enquiry-form";
import { Modal } from "@/components/ui/modal";
import { useHashModal } from "./use-hash-modal";

interface EnquiryModalProps {
  hash: string; // e.g. "#request-review": links to it open the pop-up
  source: string; // saved as the request's source_page
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode; // shown under the form, e.g. a privacy note
}

/** The enquiry form in a pop-up, opened by any link to `hash` (see useHashModal). */
export function EnquiryModal({ hash, source, eyebrow, title, description, children }: EnquiryModalProps) {
  const { open, close, formKey, markSent } = useHashModal(hash, "name");

  return (
    <Modal
      isOpen={open}
      onClose={close}
      keepMounted
      title={
        <>
          <span className="eyebrow block mb-0.5 text-[11px]">{eyebrow}</span>
          <span className="text-xl sm:text-2xl font-bold text-ink tracking-tight">{title}</span>
        </>
      }
      description={description}
    >
      <EnquiryForm key={formKey} source={source} compact onSent={markSent} />
      {children}
    </Modal>
  );
}
