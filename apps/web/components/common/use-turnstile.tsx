"use client";

import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";

// Cloudflare Turnstile: the browser gets a one-time ticket (token) proving the visitor is human, and
// the form sends it to the API, which checks it with Cloudflare (app/services/turnstile.py).
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
// Safety net: if no ticket has come after this long, turn the submit button on anyway, so a visitor
// is never stuck on "Checking..." (e.g. a slow network or a blocker silently stopping Cloudflare).
// The API still decides: live, a send without a ticket is refused with a "please refresh" message.
const GIVE_UP_AFTER_MS = 10_000;

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptLoading: Promise<void> | null = null;

/** Loads Cloudflare's script once per page, however many forms use it. */
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  scriptLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoading = null; // let a later form try again
      reject(new Error("Turnstile could not load"));
    };
    document.head.appendChild(script);
  });
  return scriptLoading;
}

export interface Turnstile {
  /** The ticket to send with the form, or null while there isn't one. */
  token: string | null;
  /** True once there's a ticket, or the check couldn't run (the API then decides). */
  ready: boolean;
  /** Ask for a fresh ticket: each one works once, e.g. after a refused send. */
  reset: () => void;
  /** Place this in the form. Visitors usually see nothing; a tick box only if Cloudflare is unsure. */
  widget: ReactElement;
}

/** The human check for a public form. Every public form sends `turnstile_token: turnstile.token`. */
export function useTurnstile(): Turnstile {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  // No site key, the script can't load, or the safety net ran out: no ticket. Laptops let that
  // through; the live API refuses.
  const [unavailable, setUnavailable] = useState(!SITE_KEY);
  const waitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** (Re)starts the safety-net countdown; a ticket arriving cancels it. */
  const startWaiting = useCallback(() => {
    clearTimeout(waitTimer.current);
    waitTimer.current = setTimeout(() => setUnavailable(true), GIVE_UP_AFTER_MS);
  }, []);

  useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;
    startWaiting();
    loadTurnstile()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        widgetId.current = window.turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          appearance: "interaction-only", // shown only when Cloudflare needs a tick
          callback: (t: string) => {
            clearTimeout(waitTimer.current); // the ticket came: no need for the safety net
            setToken(t);
            setUnavailable(false);
          },
          "expired-callback": () => setToken(null), // Cloudflare then fetches a new one by itself
          "error-callback": () => {
            setToken(null);
            setUnavailable(true);
            return true; // handled here, so Cloudflare doesn't throw
          },
        });
      })
      .catch(() => !cancelled && setUnavailable(true));
    return () => {
      cancelled = true;
      clearTimeout(waitTimer.current);
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [startWaiting]);

  const reset = useCallback(() => {
    setToken(null);
    if (SITE_KEY) startWaiting(); // the fresh ticket gets the same safety net
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, [startWaiting]);

  return { token, ready: token !== null || unavailable, reset, widget: <div ref={containerRef} /> };
}
