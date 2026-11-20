import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PaginationProps {
  page: number;
  totalPages: number;
  /**
   * The list's address, e.g. "/success-stories" or "/success-stories?treatment=ivf".
   * Page 1 links here; later pages add page=N.
   */
  basePath: string;
  className?: string;
}

function pageHref(basePath: string, page: number) {
  if (page <= 1) return basePath;
  return `${basePath}${basePath.includes("?") ? "&" : "?"}page=${page}`;
}

/** Previous / next links for a paged public list. Plain links, so search engines can follow them. */
export function Pagination({ page, totalPages, basePath, className }: PaginationProps) {
  if (totalPages <= 1) return null;
  const linkClass = buttonVariants({ variant: "outline", size: "md" });
  const hidden = "invisible"; // keeps "Page x of y" centred when one side has no link

  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-between gap-3", className)}>
      <Link
        href={pageHref(basePath, page - 1)}
        rel="prev"
        className={cn(linkClass, "rounded-full", page <= 1 && hidden)}
        aria-hidden={page <= 1}
        tabIndex={page <= 1 ? -1 : undefined}
      >
        <ChevronLeft className="h-4 w-4" />
        Previous
      </Link>
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </p>
      <Link
        href={pageHref(basePath, page + 1)}
        rel="next"
        className={cn(linkClass, "rounded-full", page >= totalPages && hidden)}
        aria-hidden={page >= totalPages}
        tabIndex={page >= totalPages ? -1 : undefined}
      >
        Next
        <ChevronRight className="h-4 w-4" />
      </Link>
    </nav>
  );
}
