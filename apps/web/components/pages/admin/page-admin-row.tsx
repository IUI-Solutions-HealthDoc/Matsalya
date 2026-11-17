"use client";

import Link from "next/link";
import { ExternalLink, Pencil } from "lucide-react";
import { BlogStatusBadge } from "@/components/blog/blog-status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { PageAdminListItem } from "./types";

interface PageAdminRowProps {
  page: PageAdminListItem;
}

export function PageAdminRow({ page }: PageAdminRowProps) {
  const editHref = `/admin/pages/${page.id}`;
  const publicPath = `/${page.slug}`;
  const updated = new Date(page.updated_at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });

  return (
    <tr className="align-top bg-card hover:bg-muted/30">
      <td className="min-w-56 max-w-md px-4 py-3">
        <Link href={editHref} className="font-semibold text-foreground hover:text-rose">
          {page.title}
        </Link>
        <p className="mt-0.5 text-muted-foreground">{publicPath}</p>
      </td>
      <td className="px-4 py-3">
        {page.is_legal ? (
          <Badge variant="secondary" className="whitespace-nowrap text-[11px] font-medium">
            Legal · v{page.version}
          </Badge>
        ) : (
          <Badge variant="muted" className="text-[11px] font-medium">Content</Badge>
        )}
      </td>
      <td className="px-4 py-3">
        <BlogStatusBadge status={page.status} />
        {page.has_pending_changes && (
          <p className="mt-1 whitespace-nowrap text-[11px] text-amber-700">Unpublished changes</p>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{updated}</td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-1">
          <Link
            href={editHref}
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            aria-label={`Edit: ${page.title}`}
          >
            <Pencil className="h-4 w-4" />
          </Link>
          {page.status === "published" && (
            <a
              href={publicPath}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
              aria-label={`View on website: ${page.title}`}
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </td>
    </tr>
  );
}
