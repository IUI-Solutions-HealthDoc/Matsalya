"use client";

import React from "react";
import Link from "next/link";
import { Inbox, Mail, Phone, FileEdit, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { DashboardKPIs } from "./types";

interface DashboardKpiCardsProps {
  kpis: DashboardKPIs;
}

const CONTENT_BREAKDOWN: {
  key: keyof Pick<
    DashboardKPIs,
    | "blog_drafts_count"
    | "treatment_drafts_count"
    | "story_drafts_count"
    | "page_drafts_count"
    | "stat_drafts_count"
  >;
  singular: string;
  plural: string;
  href: string;
}[] = [
  { key: "blog_drafts_count", singular: "blog", plural: "blogs", href: "/admin/blog" },
  { key: "treatment_drafts_count", singular: "treatment", plural: "treatments", href: "/admin/treatments" },
  { key: "story_drafts_count", singular: "story", plural: "stories", href: "/admin/stories" },
  { key: "page_drafts_count", singular: "page", plural: "pages", href: "/admin/pages" },
  { key: "stat_drafts_count", singular: "stat", plural: "stats", href: "/admin/stats" },
];

export function DashboardKpiCards({ kpis }: DashboardKpiCardsProps) {
  const newCount = kpis.new_enquiries_count ?? 0;
  const unnotified = kpis.unnotified_enquiries_count ?? 0;
  const drafts = kpis.drafts_and_pending_count ?? 0;

  const activeContentAreas = CONTENT_BREAKDOWN.map((area) => ({
    ...area,
    count: kpis[area.key] ?? 0,
  })).filter((area) => area.count > 0);

  const draftsDetail =
    activeContentAreas.length > 0
      ? activeContentAreas
          .map((a) => `${a.count} ${a.count === 1 ? a.singular : a.plural}`)
          .join(" · ")
      : "All content is live and up to date";

  const draftsHref =
    activeContentAreas.length > 0 ? activeContentAreas[0].href : "/admin/blog";

  const cards = [
    {
      title: "New enquiries",
      value: kpis.new_enquiries_count,
      detail: "Status: New (awaiting first call)",
      sub: "Open unanswered leads",
      icon: Inbox,
      href: "/admin/enquiries?status=new",
      isHot: newCount > 0,
      badgeText: newCount > 0 ? "Action needed" : "All clear",
    },
    {
      title: "Not notified",
      value: kpis.unnotified_enquiries_count,
      detail: "Clinic alert email failed or pending",
      sub: "Check email delivery status",
      icon: Mail,
      href: "/admin/enquiries",
      isWarning: unnotified > 0,
      badgeText: unnotified > 0 ? "Alert" : "Normal",
    },
    {
      title: "Call clicks, 14 days",
      value: kpis.call_clicks_14d_count,
      detail: "Taps on website Call buttons",
      sub: "Tracked across public pages",
      icon: Phone,
      href: null,
      badgeText: "Past 14 days",
    },
    {
      title: "Drafts & pending edits",
      value: kpis.drafts_and_pending_count,
      detail: draftsDetail,
      sub: drafts > 0 ? "Not yet live on website" : "Nothing waiting to publish",
      icon: FileEdit,
      href: draftsHref,
      badgeText: drafts > 0 ? "Pending" : "Up to date",
    },
  ].filter((card) => card.value !== null); // null = not this person's area

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        const content = (
          <Card
            className={`p-5 h-full flex flex-col justify-between transition-all duration-200 border ${
              card.isHot
                ? "border-rose/40 bg-gradient-to-br from-blush/60 to-white hover:border-rose/60 shadow-xs"
                : card.isWarning
                ? "border-amber-300 bg-amber-50/40 hover:border-amber-400 shadow-xs"
                : "bg-white hover:border-foreground/20 shadow-xs"
            } ${card.href ? "group cursor-pointer hover:shadow-md" : ""}`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    card.isHot
                      ? "text-rose"
                      : card.isWarning
                      ? "text-amber-600"
                      : "text-primary"
                  }`}
                />
                <span className="truncate">{card.title}</span>
              </span>
              {card.href && (
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              )}
            </div>

            <div className="my-1 space-y-1">
              <span className="block text-3xl font-extrabold tracking-tight text-foreground">
                {card.value}
              </span>
              <span className="block text-xs font-medium text-muted-foreground">
                {card.detail}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground border-t border-border/50 pt-2.5">
              <span className="min-w-0 leading-snug">{card.sub}</span>
              <span
                className={`shrink-0 font-medium px-1.5 py-0.5 rounded text-[11px] ${
                  card.isHot
                    ? "bg-rose/10 text-rose font-semibold"
                    : card.isWarning
                    ? "bg-amber-100 text-amber-800"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {card.badgeText}
              </span>
            </div>
          </Card>
        );

        if (card.href) {
          return (
            <Link key={idx} href={card.href} className="block">
              {content}
            </Link>
          );
        }

        return <div key={idx}>{content}</div>;
      })}
    </div>
  );
}

