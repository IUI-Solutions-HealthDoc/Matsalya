"use client";

import React, { Suspense, useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  EnquiryDetailModal,
  type EnquiryItem,
} from "@/components/enquiries/enquiry-detail-modal";
import { EnquiryTable } from "@/components/enquiries/enquiry-table";
import { Button } from "@/components/ui/button";
import { authFetch } from "@/lib/api";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";

const STATUS_FILTERS = [
  { label: "All Enquiries", value: "" },
  { label: "New Leads", value: "new" },
  { label: "Contacted", value: "contacted" },
  { label: "Closed", value: "closed" },
  { label: "Spam", value: "spam" },
];

const VALID_STATUSES = new Set(STATUS_FILTERS.map((f) => f.value).filter(Boolean));

function EnquiriesContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") ?? "";
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  const [statusFilter, setStatusFilter] = useState(
    VALID_STATUSES.has(initialStatus) ? initialStatus : ""
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryItem | null>(null);

  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
      });
      if (statusFilter) params.append("status", statusFilter);
      if (searchTerm.trim()) params.append("q", searchTerm.trim());

      const res = await authFetch(`/api/v1/enquiries?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setEnquiries(json.data || []);
        setTotal(json.meta?.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, searchTerm]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  const handleUpdatedEnquiry = (updated: EnquiryItem) => {
    setEnquiries((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setSelectedEnquiry(updated);
  };

  const totalPages = Math.ceil(total / pageSize) || 1;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Consultation Enquiries
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Manage patient consultation requests, track coordination follow-ups, and review website leads.
          </p>
        </div>
        <div className="text-xs text-muted-foreground self-start sm:self-auto bg-muted px-3 py-1.5 rounded-full font-medium">
          Total: <b className="text-foreground">{total}</b> leads
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {STATUS_FILTERS.map((f) => (
            <Button
              key={f.value}
              variant={statusFilter === f.value ? "primary" : "outline"}
              size="sm"
              onClick={() => {
                setStatusFilter(f.value);
                setPage(1);
              }}
              className="text-xs whitespace-nowrap rounded-full"
            >
              {f.label}
            </Button>
          ))}
        </div>

        <div className="relative flex items-center w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone, email..."
            className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground shadow-xs transition-colors focus:border-rose focus:outline-none focus:ring-1 focus:ring-rose/20"
          />
          {searchTerm && (
            <button
              onClick={() => {
                setSearchTerm("");
                setPage(1);
              }}
              className="absolute right-3 text-muted-foreground hover:text-foreground text-xs p-1"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Table Content */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
        <EnquiryTable
          enquiries={enquiries}
          loading={loading}
          hasFilters={Boolean(statusFilter || searchTerm)}
          onSelectEnquiry={setSelectedEnquiry}
        />

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20 text-xs">
            <span className="text-muted-foreground">
              Page <b>{page}</b> of <b>{totalPages}</b>
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-9 w-9 p-0"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-9 w-9 p-0"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Enquiry Detail Modal */}
      <EnquiryDetailModal
        enquiry={selectedEnquiry}
        isOpen={Boolean(selectedEnquiry)}
        onClose={() => setSelectedEnquiry(null)}
        onUpdated={handleUpdatedEnquiry}
      />
    </div>
  );
}

export default function AdminEnquiriesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading enquiries...</div>}>
      <EnquiriesContent />
    </Suspense>
  );
}
