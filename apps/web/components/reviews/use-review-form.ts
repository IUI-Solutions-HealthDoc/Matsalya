"use client";

import { useState, type FormEvent } from "react";
import { isValidName, NAME_ERROR } from "@/lib/person-name";

export const MAX_REVIEW = 600;

/** The "Share your experience" form: checks it, sends it, and remembers whether it was sent. */
export function useReviewForm(onSent: () => void) {
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameLeft, setNameLeft] = useState(false); // the visitor left the name box at least once
  // The name is optional, but part of it is shown on the website: letters only (and "&" for a couple)
  const nameInvalid = name.trim() !== "" && !isValidName(name, { allowAnd: true });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (nameInvalid) return setNameLeft(true); // shows the message under the name box
    if (!body.trim()) return setError("Please write a few words about your experience.");
    if (!rating) return setError("Please choose a rating from 1 to 5 hearts.");
    if (!consent) return setError("Please tick the box so we may publish your review.");
    setError(null);
    setSending(true);
    try {
      const response = await fetch("/api/v1/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || null, body: body.trim(), rating, consent, honeypot }),
      });
      if (response.status === 429) throw new Error("You've sent a few reviews already. Please try again later.");
      if (!response.ok) throw new Error("Your review couldn't be sent. Please try again.");
      setSent(true);
      onSent();
    } catch (err) {
      setError(err instanceof TypeError ? "Could not reach our server. Please try again." : (err as Error).message);
    } finally {
      setSending(false);
    }
  }

  return {
    fields: { name, body, rating, consent, honeypot },
    set: { name: setName, body: setBody, rating: setRating, consent: setConsent, honeypot: setHoneypot },
    nameError: nameLeft && nameInvalid ? NAME_ERROR : null,
    leaveName: () => setNameLeft(true),
    sending,
    sent,
    error,
    submit,
  };
}
