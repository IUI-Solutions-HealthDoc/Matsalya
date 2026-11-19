"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Opens a pop-up from any link to `hash` (the page's buttons, or a shared link such as
 * /second-opinion#request-review) and focuses the field `focusId`. What was typed is kept if it's
 * closed by accident; call `markSent` after a successful send and the form is emptied on close
 * (a new `formKey`). Closing gives keyboard focus back to the link that opened it.
 */
export function useHashModal(hash: string, focusId: string) {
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
    if (open) requestAnimationFrame(() => document.getElementById(focusId)?.focus());
  }, [open, focusId]);

  function close() {
    setOpen(false);
    // Drop the hash from the address, so the same link can open it again
    if (location.hash === hash) history.replaceState(null, "", location.pathname + location.search);
    if (sent.current) {
      sent.current = false;
      setFormKey((k) => k + 1);
    }
    opener.current?.focus();
    opener.current = null;
  }

  return { open, close, formKey, markSent: () => (sent.current = true) };
}
