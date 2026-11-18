import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const sectionVariants = cva(
  "first-of-type:border-t-0 first-of-type:pt-24 first-of-type:sm:pt-28 md:first-of-type:pt-32 last-of-type:border-b-0",
  {
  variants: {
    tone: {
      white: "bg-white",
      sky: "bg-sky border-y border-sky-2",
      blush: "bg-blush border-y border-line",
      "blush-fade": "bg-gradient-to-b from-blush to-white border-t border-line",
      "sky-fade": "bg-gradient-to-b from-sky to-white border-t border-sky-2",
    },
    spacing: {
      md: "py-20",
      lg: "py-24",
    },
  },
  defaultVariants: {
    tone: "white",
    spacing: "md",
  },
});

export interface SectionProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof sectionVariants> {}

/** A full-width page band with a centred 1120px content column. */
export function Section({ tone, spacing, className, children, ...props }: SectionProps) {
  return (
    <section className={cn(sectionVariants({ tone, spacing }), className)} {...props}>
      <div className="container mx-auto max-w-[1120px] px-6">{children}</div>
    </section>
  );
}

interface SectionHeaderProps {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  /** Optional link shown on the right, e.g. "View all →" (left-aligned headers only). */
  action?: React.ReactNode;
  /** Use "h1" for the header that opens a page (one per page). */
  as?: "h1" | "h2";
  className?: string;
}

/** The eyebrow + heading + intro text block that opens most sections. */
export function SectionHeader({
  eyebrow,
  title,
  description,
  align = "left",
  action,
  as: Heading = "h2",
  className,
}: SectionHeaderProps) {
  const text = (
    <div className={cn(align === "center" && "text-center max-w-xl mx-auto")}>
      {eyebrow && <span className="eyebrow block mb-2">{eyebrow}</span>}
      <Heading className="text-3xl sm:text-4xl font-bold text-ink tracking-tight">{title}</Heading>
      {description && (
        <p className={cn("text-mutedInk mt-3", align === "left" && "max-w-xl")}>{description}</p>
      )}
    </div>
  );

  if (align === "center" || !action) {
    return <div className={cn("mb-12", className)}>{text}</div>;
  }

  return (
    <div
      className={cn("flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12", className)}
    >
      {text}
      <div className="self-start md:self-end">{action}</div>
    </div>
  );
}
