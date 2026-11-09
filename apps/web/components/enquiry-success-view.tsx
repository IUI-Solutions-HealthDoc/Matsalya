"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";

interface EnquirySuccessViewProps {
  name: string;
  phone: string;
  email?: string;
}

export function EnquirySuccessView({
  name,
  phone,
  email,
}: EnquirySuccessViewProps) {
  return (
    <div className="rounded-2xl bg-sky p-8 text-center border border-sky-2">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blush text-rose">
        <CheckCircle2 className="h-8 w-8 text-rose" />
      </div>
      <h3 className="text-2xl font-bold text-ink mb-2">Request Received</h3>
      <p className="text-mutedInk text-sm mb-4 max-w-md mx-auto">
        Thank you, <b>{name}</b>.{" "}
        {email ? (
          <>
            We have sent an automated confirmation to <b>{email}</b>. Our medical
            coordination team will phone you shortly to discuss timings and answer your questions.
          </>
        ) : (
          <>
            Our medical coordination team will telephone you at <b>{phone}</b> shortly to
            discuss timings and answer your questions.
          </>
        )}
      </p>
      <p className="text-xs text-mutedInk">
        Need immediate assistance? Call our direct clinic helpline:{" "}
        <a href="tel:+919876543210" className="font-semibold text-rose hover:underline">
          +91 98765 43210
        </a>
      </p>
    </div>
  );
}

