"use client";

import { useEffect, useRef, useState } from "react";
import { EnquiryForm } from "@/components/enquiry-form";
import { Modal } from "@/components/ui/modal";

const HASH = "#request-review";

/**
 * The case review form, in a pop-up. Any link to #request-review opens it (the page's buttons, or a
 * shared /second-opinion#request-review link). What was typed is kept if it's closed by accident and
 * cleared only after a successful send. Closing gives keyboard focus back to the button that opened it.
 */
export function RequestReviewModal() {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0); // a new key = an empty form
  const sent = useRef(false);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const openFromHash = () => location.hash === HASH && setOpen(true);
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.<HTMLElement>(`a[href="${HASH}"]`);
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
  }, []);

  useEffect(() => {
    if (open) requestAnimationFrame(() => document.getElementById("name")?.focus()); // the first field
  }, [open]);

  function close() {
    setOpen(false);
    // Drop the #request-review from the address, so the same link can open it again
    if (location.hash === HASH) history.replaceState(null, "", location.pathname + location.search);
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
          <span className="eyebrow block mb-0.5 text-[11px]">Case Review</span>
          <span className="text-xl sm:text-2xl font-bold text-ink tracking-tight">Request a Case Review</span>
        </>
      }
      description="Leave your contact details and our clinical coordination team will phone you to discuss your case history."
    >
      <EnquiryForm key={formKey} source="second-opinion" compact onSent={() => (sent.current = true)} />
      <div className="mt-3 pt-2.5 border-t border-line/60 text-center">
        <p className="text-[11px] text-mutedInk leading-tight">
          DPDP Act Compliant • Encrypted &amp; Strictly Confidential • We never contact your current clinic without consent.
        </p>
      </div>
    </Modal>
  );
}
