import React from "react";
import { cn } from "@/lib/utils";

/** White rounded box with a soft border, used for treatment, pillar and info cards. */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-2xl bg-white p-6 shadow-sm border border-line", className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("font-bold text-lg text-ink mb-2", className)} {...props} />;
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-mutedInk leading-relaxed", className)} {...props} />;
}
