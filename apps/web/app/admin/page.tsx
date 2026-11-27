"use client";

import React from "react";
import Link from "next/link";
import { RotateCw, AlertCircle, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDashboard } from "@/components/dashboard/use-dashboard";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { DashboardKpiCards } from "@/components/dashboard/dashboard-kpi-cards";
import { EnquiriesFollowUpCard } from "@/components/dashboard/enquiries-follow-up-card";
import { CallClicksChart } from "@/components/dashboard/call-clicks-chart";
import { NeedsAttentionCard } from "@/components/dashboard/needs-attention-card";
import { QuickActionsCard } from "@/components/dashboard/quick-actions-card";

export default function AdminDashboardPage() {
  const { data, loading, error, refetch } = useDashboard();

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <Card className="p-8 text-center bg-white border border-rose-200 shadow-xs max-w-lg mx-auto my-12">
          <AlertCircle className="h-10 w-10 text-rose mx-auto mb-3" />
          <h2 className="text-lg font-bold text-foreground">
            Unable to load dashboard
          </h2>
          <p className="text-sm text-muted-foreground mt-1 mb-6">
            {error || "An unexpected error occurred while fetching dashboard metrics."}
          </p>
          <div className="flex items-center justify-center gap-3">
            <Button onClick={() => refetch()} className="gap-2">
              <RotateCw className="h-4 w-4" />
              <span>Try Again</span>
            </Button>
            {error?.includes("Session expired") && (
              <Link href="/admin/login">
                <Button variant="outline" className="gap-2">
                  <LogIn className="h-4 w-4" />
                  <span>Sign In</span>
                </Button>
              </Link>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Hospital Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Real-time consultation requests, conversion tracking, and publishing overview
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5 text-xs font-semibold"
          >
            <RotateCw className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <DashboardKpiCards kpis={data.kpis} />

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (Enquiries & Call Clicks): only for roles that see enquiries */}
        {data.recent_enquiries && data.call_clicks_chart && (
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            <EnquiriesFollowUpCard
              enquiries={data.recent_enquiries}
              onRefresh={refetch}
            />
            <CallClicksChart days={data.call_clicks_chart} />
          </div>
        )}

        {/* Right Column (Needs Attention & Quick Actions) */}
        <div
          className={
            data.recent_enquiries
              ? "lg:col-span-5 xl:col-span-4 space-y-6"
              : "lg:col-span-12 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start"
          }
        >
          <NeedsAttentionCard items={data.needs_attention} />
          <QuickActionsCard />
        </div>
      </div>
    </div>
  );
}
