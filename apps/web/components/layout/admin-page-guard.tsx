"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useAuth } from "@/lib/use-auth";
import { permissionFor } from "./admin-nav";

/**
 * Shows the page only if the person's role may use it. Otherwise the page isn't mounted at
 * all, so it loads no data. (The API refuses those requests anyway; this is for a clear
 * message instead of a broken page when someone types the address.)
 */
export function AdminPageGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading, can } = useAuth();
  const needed = permissionFor(pathname);

  if (!needed) return <>{children}</>;
  if (loading) return null; // don't start loading a page we may not show
  // No user = the session ran out: the page shows its usual "please log in again"
  if (!user || can(needed)) return <>{children}</>;

  return (
    <EmptyState
      className="my-12"
      icon={<ShieldOff className="h-6 w-6" />}
      title="Unauthorized access"
      description="Your role doesn't allow access to this page."
      action={
        <Link href="/admin">
          <Button>Go to dashboard</Button>
        </Link>
      }
    />
  );
}
