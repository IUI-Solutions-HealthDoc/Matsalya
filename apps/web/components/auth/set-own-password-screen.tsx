"use client";

import Image from "next/image";
import { KeyRound } from "lucide-react";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { Button } from "@/components/ui/button";
import { roleLabel } from "@/lib/permissions";
import { useAuth } from "@/lib/use-auth";

/**
 * Shown instead of the admin panel while someone still has the temporary password an Admin
 * gave them. The API refuses everything else until they change it; this just explains why.
 */
export function SetOwnPasswordScreen() {
  const { user, refresh, logout } = useAuth();

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/20 px-4 py-10">
      <div className="w-full max-w-md space-y-5 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <Image src="/favicon.png" alt="Matsalya Logo" width={32} height={32} className="h-8 w-8 shrink-0 object-contain" />
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <KeyRound className="h-5 w-5 shrink-0 text-primary" />
              Set your own password
            </h1>
            <p className="break-all text-xs text-muted-foreground">{user?.email}</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          You logged in with a temporary password. Choose your own password to start using the {roleLabel(user?.role)} panel.
        </p>
        {/* The new login cookies come with the reply; refresh() then reads the updated account */}
        <ChangePasswordForm currentLabel="Temporary password" submitButtonText="Set password" onSuccess={refresh} />
        <div className="border-t border-border pt-3 text-right">
          <Button variant="ghost" size="sm" className="h-9" onClick={logout}>
            Log out
          </Button>
        </div>
      </div>
    </div>
  );
}
