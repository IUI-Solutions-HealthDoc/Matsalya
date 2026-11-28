"use client";

import React from "react";
import Link from "next/link";
import {
  Mail,
  FileEdit,
  Image as ImageIcon,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { NeedsAttentionItem } from "./types";

interface NeedsAttentionCardProps {
  items: NeedsAttentionItem[];
}

export function NeedsAttentionCard({ items }: NeedsAttentionCardProps) {
  const totalCount = items.reduce((sum, item) => sum + (item.count ?? 1), 0);
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "email_failed":
        return Mail;
      case "draft_pending":
        return FileEdit;
      case "missing_alt":
        return ImageIcon;
      default:
        return AlertTriangle;
    }
  };

  return (
    <Card className="p-6 bg-white border shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-foreground">Needs attention</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Operational alerts and pending compliance tasks
          </p>
        </div>
        {totalCount > 0 ? (
          <span className="flex min-w-5 h-5 px-1.5 items-center justify-center rounded-full bg-rose/10 text-xs font-bold text-rose">
            {totalCount}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-xs text-emerald-600 font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 text-center border border-dashed rounded-lg bg-muted/20">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 mb-1.5" />
          <p className="text-xs font-semibold text-foreground">All systems clear</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 max-w-[200px]">
            No emails pending, articles waiting, or accessibility warnings.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border/50 text-xs">
          {items.map((item, idx) => {
            const Icon = getCategoryIcon(item.category);
            const isCritical = item.severity === "critical";

            return (
              <li
                key={idx}
                className="py-3 flex items-start justify-between gap-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      isCritical
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground leading-snug">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>

                <Link href={item.action_url} className="shrink-0 pt-0.5">
                  <Button variant="outline" size="sm" className="h-7 text-[11px] px-2.5 gap-1 font-semibold">
                    <span>{item.action_label}</span>
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

