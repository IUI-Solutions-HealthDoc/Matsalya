"use client";

import React from "react";
import { EnquiryStatusBadge } from "./enquiry-status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Inbox } from "lucide-react";
import type { EnquiryItem } from "./types";

interface EnquiryTableProps {
  enquiries: EnquiryItem[];
  loading: boolean;
  hasFilters: boolean;
  onSelectEnquiry: (enquiry: EnquiryItem) => void;
}

export function EnquiryTable({
  enquiries,
  loading,
  hasFilters,
  onSelectEnquiry,
}: EnquiryTableProps) {
  if (loading) {
    return (
      <div className="p-6 space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (enquiries.length === 0) {
    return (
      <EmptyState
        icon={<Inbox className="h-6 w-6" />}
        title="No enquiries found"
        description={
          hasFilters
            ? "Try clearing or changing your filters to see more results."
            : "No patient consultation requests submitted yet."
        }
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 border-b border-border text-muted-foreground font-semibold uppercase tracking-wider">
          <tr>
            <th className="py-3 px-4">Date</th>
            <th className="py-3 px-4">Patient</th>
            <th className="py-3 px-4">Phone / Contact</th>
            <th className="py-3 px-4">Language</th>
            <th className="py-3 px-4">Source</th>
            <th className="py-3 px-4">Status</th>
            <th className="py-3 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {enquiries.map((enq) => (
            <tr
              key={enq.id}
              className="hover:bg-muted/30 transition-colors cursor-pointer"
              onClick={() => onSelectEnquiry(enq)}
            >
              <td className="py-3 px-4 whitespace-nowrap text-muted-foreground">
                {new Date(enq.created_at).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </td>
              <td className="py-3 px-4 font-semibold text-foreground">
                {enq.name}
              </td>
              <td className="py-3 px-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium text-foreground">{enq.phone}</span>
                  <span className="text-[11px] text-muted-foreground">{enq.email}</span>
                </div>
              </td>
              <td className="py-3 px-4 text-foreground">{enq.preferred_language}</td>
              <td className="py-3 px-4 text-muted-foreground">{enq.source_page}</td>
              <td className="py-3 px-4">
                <EnquiryStatusBadge status={enq.status} />
              </td>
              <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs rounded-lg"
                  onClick={() => onSelectEnquiry(enq)}
                >
                  View &amp; Manage
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

