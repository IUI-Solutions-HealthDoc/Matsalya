"use client";

import React from "react";
import { Phone, Mail, Languages, Compass } from "lucide-react";
import type { EnquiryItem } from "./types";

interface EnquiryContactCardsProps {
  enquiry: EnquiryItem;
}

export function EnquiryContactCards({ enquiry }: EnquiryContactCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {/* Phone Card */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border shadow-xs">
        <div className="h-9 w-9 rounded-lg bg-rose/10 flex items-center justify-center shrink-0">
          <Phone className="h-4 w-4 text-rose" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            Phone Number
          </span>
          <a
            href={`tel:${enquiry.phone}`}
            className="text-sm font-semibold text-rose hover:underline truncate block"
          >
            {enquiry.phone}
          </a>
        </div>
      </div>

      {/* Email Card */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border shadow-xs">
        <div className="h-9 w-9 rounded-lg bg-rose/10 flex items-center justify-center shrink-0">
          <Mail className="h-4 w-4 text-rose" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            Email Address
          </span>
          {enquiry.email && enquiry.email.trim() ? (
            <a
              href={`mailto:${enquiry.email}`}
              className="text-sm font-medium text-foreground hover:underline truncate block"
            >
              {enquiry.email}
            </a>
          ) : (
            <span className="text-xs text-muted-foreground italic">Not provided</span>
          )}
        </div>
      </div>

      {/* Language Card */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border shadow-xs">
        <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <Languages className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            Language
          </span>
          <span className="text-xs font-semibold text-foreground">
            {enquiry.preferred_language || "English"}
          </span>
        </div>
      </div>

      {/* Source Page Card */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border shadow-xs">
        <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <Compass className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            Source Page
          </span>
          <span className="text-xs font-medium text-foreground truncate block">
            {enquiry.source_page || "contact"}
          </span>
        </div>
      </div>
    </div>
  );
}

