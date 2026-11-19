"use client";

import { useHashModal } from "@/components/common/use-hash-modal";
import { Modal } from "@/components/ui/modal";
import { ReviewForm } from "./review-form";

/** The "Share your experience" form in a pop-up. Any link to `hash` opens it. */
export function ShareReviewModal({ hash }: { hash: string }) {
  const { open, close, formKey, markSent } = useHashModal(hash, "review-name");

  return (
    <Modal
      isOpen={open}
      onClose={close}
      keepMounted
      title={
        <>
          <span className="eyebrow mb-0.5 block text-[11px]">Your experience</span>
          <span className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Share your review</span>
        </>
      }
      description="Our team reads every review before it appears on the website."
    >
      <ReviewForm key={formKey} onSent={markSent} />
    </Modal>
  );
}
