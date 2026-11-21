import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Crumb } from "@/lib/json-ld";
import { cn } from "@/lib/utils";

/** Home › … › current page. Pass the same crumbs to breadcrumbList() for the JSON-LD. */
export function Breadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-8 text-[13px] text-rose">
      <ol className="flex items-center gap-1.5">
        <li>
          <Link href="/" className="font-medium underline-offset-4 hover:underline">
            Home
          </Link>
        </li>
        {crumbs.map(([name, path], i) => {
          const isCurrent = i === crumbs.length - 1; // the page you're on isn't a link
          return (
            <li
              key={path}
              aria-current={isCurrent ? "page" : undefined}
              className={cn("flex items-center gap-1.5", isCurrent && "min-w-0 font-semibold text-ink")}
            >
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-rose/40" aria-hidden="true" />
              {isCurrent ? (
                <span className="truncate">{name}</span>
              ) : (
                <Link href={path} className="font-medium underline-offset-4 hover:underline">
                  {name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
