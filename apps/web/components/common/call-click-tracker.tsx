"use client";

import { useEffect } from "react";

/**
 * Counts taps on any phone ("tel:") link on the public site, for the dashboard's "Call clicks"
 * card. One listener covers every Call button (header, hero, contact page, mobile bar) without
 * changing them. The count is sent in the background and never delays or blocks the call.
 */
export function CallClickTracker() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element).closest?.('a[href^="tel:"]')) return;
      const path = location.pathname;
      const treatment = path.match(/^\/treatments\/([^/]+)$/)?.[1];
      fetch("/api/v1/events/call-click", {
        method: "POST",
        keepalive: true, // still sent if the phone app takes over the page
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "phone_call", source_page: path, treatment_slug: treatment ?? null }),
      }).catch(() => {}); // a lost count must never bother the visitor
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
