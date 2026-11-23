"use client";

import { HeartRating } from "@/components/common/heart-rating";
import { MAX_REVIEW, useReviewForm } from "./use-review-form";

const FIELD =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-rose focus:ring-2 focus:ring-blush-2";
const LABEL = "text-sm font-semibold text-ink";
const OPTIONAL = <span className="text-xs font-normal text-mutedInk">(optional)</span>;
const REQUIRED = (
  <span className="font-bold text-rose" aria-hidden>
    *
  </span>
);

export function ReviewForm({ onSent }: { onSent: () => void }) {
  const { fields, set, sending, sent, error, submit, turnstile } = useReviewForm(onSent);

  if (sent) {
    return (
      <div role="status" className="rounded-2xl bg-gradient-to-r from-blush to-sky p-6 text-center">
        <p className="font-semibold text-ink">Thank you for sharing your experience.</p>
        <p className="mt-1 text-sm text-mutedInk">We&rsquo;ll read your review and may publish it on our website.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {/* Hidden from people; bots that fill it in are ignored */}
      <input
        type="text"
        name="website"
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
        value={fields.honeypot}
        onChange={(e) => set.honeypot(e.target.value)}
      />

      <div className="space-y-1">
        <label htmlFor="review-name" className={LABEL}>
          Your name {OPTIONAL}
        </label>
        <input
          id="review-name"
          className={FIELD}
          maxLength={120}
          autoComplete="name"
          value={fields.name}
          onChange={(e) => set.name(e.target.value)}
        />
        <p className="text-xs text-mutedInk">We show only your first name and the first letter of your surname.</p>
      </div>

      <div className="space-y-1">
        <label htmlFor="review-body" className={LABEL}>
          Your review {REQUIRED}
        </label>
        <textarea
          id="review-body"
          rows={5}
          maxLength={MAX_REVIEW}
          required
          className={`${FIELD} resize-none`}
          value={fields.body}
          onChange={(e) => set.body(e.target.value)}
          aria-describedby="review-body-help"
        />
        <p id="review-body-help" className="flex justify-between gap-3 text-xs text-mutedInk">
          <span>Please don&rsquo;t include medical details.</span>
          <span>
            {fields.body.length}/{MAX_REVIEW}
          </span>
        </p>
      </div>

      <div className="space-y-1">
        <span className={LABEL}>Your rating {REQUIRED}</span>
        <HeartRating value={fields.rating} onChange={set.rating} required className="-ml-2.5 flex" />
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-snug text-mutedInk">
        <input
          type="checkbox"
          checked={fields.consent}
          onChange={(e) => set.consent(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-rose"
        />
        I agree that Matsalya may publish this review on its website.
      </label>

      {error && (
        <p role="alert" className="rounded-xl border border-blush-2 bg-blush p-2.5 text-xs font-semibold text-rose">
          {error}
        </p>
      )}

      {/* The human check: usually invisible; a tick box appears only if Cloudflare is unsure */}
      {turnstile.widget}

      <button
        type="submit"
        disabled={sending || !turnstile.ready}
        className="w-full rounded-full bg-rose px-6 py-3 text-sm font-semibold tracking-wide text-white shadow-sm transition-colors hover:bg-rose-hover disabled:opacity-50"
      >
        {!turnstile.ready ? "Checking..." : sending ? "Sending..." : "Send my review"}
      </button>
    </form>
  );
}
