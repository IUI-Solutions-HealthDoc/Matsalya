"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { useAuth } from "@/lib/use-auth";

/** My account: change your own name, or log yourself out on every device. */
export function useMyAccount() {
  const { refresh, logout } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function attempt(call: () => Promise<{ data?: unknown; error?: unknown; response: Response }>) {
    setBusy(true);
    try {
      const { data, error, response } = await call();
      if (data) return true;
      toast({ title: "Could not save", description: apiErrorMessage(error, "Please try again.", response), variant: "destructive" });
    } catch {
      toast({ title: "Could not save", description: "Could not reach the server. Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
    return false;
  }

  async function saveName(fullName: string) {
    if (!(await attempt(() => client.PATCH("/api/v1/auth/me", { body: { full_name: fullName } })))) return;
    await refresh(); // so the sidebar shows the new name
    toast({ title: "Name saved", description: "Your new name is saved.", variant: "success" });
  }

  async function logoutEverywhere() {
    if (await attempt(() => client.POST("/api/v1/auth/logout-everywhere"))) await logout();
  }

  return { busy, saveName, logoutEverywhere };
}
