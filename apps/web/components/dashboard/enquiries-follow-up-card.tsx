"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Phone, Clock, Inbox, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { authFetch } from "@/lib/api";
import {
  EnquiryDetailModal,
  type EnquiryItem,
} from "@/components/enquiries/enquiry-detail-modal";
import type { DashboardEnquiryItem } from "./types";

interface EnquiriesFollowUpCardProps {
  enquiries: DashboardEnquiryItem[];
  onRefresh?: () => void;
}

export function EnquiriesFollowUpCard({
  enquiries,
  onRefresh,
}: EnquiriesFollowUpCardProps) {
  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryItem | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleRowClick = async (enquiry: DashboardEnquiryItem) => {
    setLoadingId(enquiry.id);
    try {
      const res = await authFetch(`/api/v1/enquiries/${enquiry.id}`);
      if (res.ok) {
        const json = await res.json();
        setSelectedEnquiry(json.data);
      }
    } catch {
      // Fallback
    } finally {
      setLoadingId(null);
    }
  };

  const formatRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    } catch {
      return dateStr;
    }
  };

  return (
    <>
      <Card className="p-6 bg-white border shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Enquiries to follow up
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Recent consultation requests awaiting hospital response
              </p>
            </div>
            <Link href="/admin/enquiries">
              <Button variant="ghost" size="sm" className="gap-1 text-xs font-semibold">
                <span>View all</span>
                <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </div>

          {enquiries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground border border-dashed rounded-lg bg-muted/20">
              <Inbox className="h-8 w-8 mb-2 text-muted-foreground/60" />
              <p className="text-sm font-medium text-foreground">No pending enquiries</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                All visitor consultation requests have been attended to or closed.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-6 sm:mx-0">
              <table className="w-full text-left border-collapse min-w-[480px]">
                <thead>
                  <tr className="border-b border-border/60 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="py-2.5 px-3">Patient / Source</th>
                    <th className="py-2.5 px-3">Phone</th>
                    <th className="py-2.5 px-3">Received</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-xs">
                  {enquiries.map((enq) => {
                    const isLoading = loadingId === enq.id;
                    return (
                      <tr
                        key={enq.id}
                        onClick={() => handleRowClick(enq)}
                        className="group hover:bg-muted/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-3">
                          <div className="font-semibold text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                            {isLoading && (
                              <Loader2 className="h-3 w-3 animate-spin text-primary" />
                            )}
                            <span>{enq.name}</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                            {enq.source_page || "Website"}
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono text-muted-foreground">
                          <span className="flex items-center gap-1 text-[11px]">
                            <Phone className="h-3 w-3 text-muted-foreground/70" />
                            {enq.phone}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-muted-foreground text-[11px] whitespace-nowrap">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-muted-foreground/70" />
                            {formatRelativeTime(enq.created_at)}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {enq.notification_status === "failed" ? (
                            <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
                              Email failed
                            </span>
                          ) : enq.status === "new" ? (
                            <span className="inline-flex items-center rounded-full bg-rose/10 px-2 py-0.5 text-[10px] font-semibold text-rose">
                              New
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground capitalize">
                              {enq.status}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>

      {/* Enquiry Detail Modal */}
      <EnquiryDetailModal
        enquiry={selectedEnquiry}
        isOpen={Boolean(selectedEnquiry)}
        onClose={() => setSelectedEnquiry(null)}
        onUpdated={() => {
          setSelectedEnquiry(null);
          onRefresh?.();
        }}
      />
    </>
  );
}

