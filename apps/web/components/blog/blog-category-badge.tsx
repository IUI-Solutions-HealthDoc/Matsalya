"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { getCategoryLabel } from "./types";

interface BlogCategoryBadgeProps {
  category: string;
  className?: string;
}

export function BlogCategoryBadge({ category, className = "" }: BlogCategoryBadgeProps) {
  const label = getCategoryLabel(category);

  return (
    <Badge
      variant="outline"
      className={`bg-rose/5 text-rose border-rose/20 text-[11px] font-medium tracking-wide ${className}`}
    >
      {label}
    </Badge>
  );
}

