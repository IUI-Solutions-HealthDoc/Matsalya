import { ExternalLink } from "lucide-react";

/** A text link that opens in a new tab, e.g. an admin's "Preview" or "View live page". */
export function NewTabLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex min-h-9 items-center gap-1.5 font-semibold text-rose hover:underline"
    >
      {children} <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}
