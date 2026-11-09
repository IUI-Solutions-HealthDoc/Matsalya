"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";

interface BlogStatusBadgeProps {
  status: string;
}

export function BlogStatusBadge({ status }: BlogStatusBadgeProps) {
  const normalized = status.toLowerCase();

  if (normalized === "published") {
    return (
      <Badge
        variant="outline"
        className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-medium"
      >
        Published
      </Badge>
    );
  }

  if (normalized === "draft") {
    return (
      <Badge
        variant="outline"
        className="bg-amber-50 text-amber-700 border-amber-200 text-[11px] font-medium"
      >
        Draft
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className="bg-muted text-muted-foreground border-border text-[11px] font-medium"
    >
      {status}
    </Badge>
  );
}

