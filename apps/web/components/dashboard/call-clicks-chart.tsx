"use client";

import React from "react";
import { PhoneCall } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { CallClickDay } from "./types";

interface CallClicksChartProps {
  days: CallClickDay[];
}

export function CallClicksChart({ days }: CallClicksChartProps) {
  const maxCount = Math.max(1, ...days.map((d) => d.count));
  const totalClicks = days.reduce((sum, d) => sum + d.count, 0);

  const startDate = days[0]?.label || "14 days ago";
  const endDate = "Today";

  return (
    <Card className="p-6 bg-white border shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-foreground">Call button clicks</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Phone clicks recorded from website Call buttons
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          <PhoneCall className="h-3 w-3" />
          <span>{totalClicks} total clicks</span>
        </div>
      </div>

      <div className="pt-2">
        {/* Bars Container */}
        <div className="h-32 flex items-end justify-between gap-1.5 sm:gap-2 px-1 pb-1 border-b border-border/60">
          {days.map((day, idx) => {
            const heightPercent = Math.max(6, Math.round((day.count / maxCount) * 100));
            const isToday = idx === days.length - 1;

            return (
              <div
                key={day.date}
                className="group relative flex-1 flex flex-col items-center h-full justify-end"
              >
                {/* Tooltip */}
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-foreground text-background text-[10px] font-medium px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity duration-150 shadow-md z-20">
                  {day.count} {day.count === 1 ? "click" : "clicks"} ({day.label})
                </div>

                {/* Bar */}
                <div
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full rounded-t-sm transition-all duration-300 ${
                    isToday
                      ? "bg-rose group-hover:bg-rose-hover"
                      : day.count > 0
                      ? "bg-primary/80 group-hover:bg-primary"
                      : "bg-muted/70 group-hover:bg-muted"
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* X-Axis Labels */}
        <div className="flex items-center justify-between text-[11px] text-muted-foreground font-medium pt-2 px-1">
          <span>{startDate}</span>
          <span className="text-xs text-muted-foreground/80">14 days</span>
          <span className="font-semibold text-foreground">{endDate}</span>
        </div>
      </div>
    </Card>
  );
}

