"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { EnquiryForm } from "@/components/enquiry-form";
import { Modal } from "@/components/ui/modal";

interface EnquiryModalProps {
  hash: string; // e.g. "#request-review": links to it open the pop-up
  source: string; // saved as the request's source_page
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode; // shown under the form, e.g. a privacy note
}

/**
 * The enquiry form in a pop-up. Any link to `hash` opens it (the page's buttons, or a shared link such as
 * /second-opinion#request-review). What was typed is kept if it's closed by accident and cleared only
 * after a successful send. Closing gives keyboard focus back to the button that opened it.
 */
export function EnquiryModal({ hash, source, eyebrow, title, description, children }: EnquiryModalProps) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0); // a new key = an empty form
  const sent = useRef(false);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const openFromHash = () => location.hash === hash && setOpen(true);
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.<HTMLElement>(`a[href="${hash}"]`);
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); // open here instead of jumping down the page
      opener.current = link;
      setOpen(true);
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", openFromHash);
      document.removeEventListener("click", onClick);
    };
  }, [hash]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => document.getElementById("name")?.focus()); // the first field
  }, [open]);

  function close() {
    setOpen(false);
    // Drop the #request-review from the address, so the same link can open it again
    if (location.hash === hash) history.replaceState(null, "", location.pathname + location.search);
    if (sent.current) {
      sent.current = false;
      setFormKey((k) => k + 1);
    }
    opener.current?.focus();
    opener.current = null;
  }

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
      <EnquiryForm key={formKey} source={source} compact onSent={() => (sent.current = true)} />
      {children}
    </Modal>
  );
}
