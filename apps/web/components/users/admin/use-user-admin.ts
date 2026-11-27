"use client";

import { useCallback, useEffect, useState } from "react";
import type { components } from "@packages/api-client";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";

export type StaffUser = components["schemas"]["UserRead"];
export type NewUser = components["schemas"]["UserCreate"];
export type UserChanges = components["schemas"]["UserUpdate"];
/** Actions that ask "are you sure?" first. */
export type UserAction = "deactivate" | "reset" | "logout";

type Call<T> = () => Promise<{ data?: { data: T }; error?: unknown; response: Response }>;

export function useUserAdmin() {
  const { toast } = useToast();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<StaffUser | "new" | null>(null);
  const [confirming, setConfirming] = useState<{ user: StaffUser; action: UserAction } | null>(null);
  // A temporary password, shown once right after adding a user or resetting theirs
  const [issued, setIssued] = useState<{ user: StaffUser; password: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error, response } = await client.GET("/api/v1/users");
      setLoadError(data ? null : apiErrorMessage(error, "Could not load users.", response));
      setUsers(data?.data ?? []);
    } catch {
      setLoadError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const keep = (user: StaffUser) =>
    setUsers((prev) => (prev.some((u) => u.id === user.id) ? prev.map((u) => (u.id === user.id ? user : u)) : [...prev, user]));

  /** Runs one API call; returns its data, or null after showing what went wrong. */
  async function run<T>(call: Call<T>, done?: { title: string; description: string }): Promise<T | null> {
    setBusy(true);
    try {
      const { data, error, response } = await call();
      if (!data) throw new Error(apiErrorMessage(error, "Please try again.", response));
      if (done) toast({ ...done, variant: "success" });
      return data.data;
    } catch (e) {
      const message = e instanceof TypeError ? "Could not reach the server. Please try again." : (e as Error).message;
      toast({ title: "Could not save", description: message, variant: "destructive" });
      return null;
    } finally {
      setBusy(false);
    }
  }

  const path = (user: StaffUser) => ({ params: { path: { user_id: user.id } } });

  async function save(body: NewUser | UserChanges) {
    if (editing === "new") {
      const added = await run(() => client.POST("/api/v1/users", { body: body as NewUser }));
      if (!added) return;
      keep(added.user);
      setIssued({ user: added.user, password: added.temporary_password });
    } else if (editing) {
      const roleChanged = body.role !== editing.role;
      const saved = await run(() => client.PATCH("/api/v1/users/{user_id}", { ...path(editing), body }), {
        title: "User saved",
        description: roleChanged ? "They're logged out and log in again with the new role." : "Changes saved.",
      });
      if (!saved) return;
      keep(saved);
    }
    setEditing(null);
  }

  async function reactivate(user: StaffUser) {
    const saved = await run(() => client.PATCH("/api/v1/users/{user_id}", { ...path(user), body: { is_active: true } }), {
      title: "User reactivated",
      description: "They can log in again.",
    });
    if (saved) keep(saved);
  }

  async function confirm() {
    if (!confirming) return;
    const { user, action } = confirming;
    if (action === "reset") {
      const reset = await run(() => client.POST("/api/v1/users/{user_id}/reset-password", path(user)));
      if (!reset) return;
      keep(reset.user);
      setIssued({ user: reset.user, password: reset.temporary_password });
    } else {
      const saved = await run(
        action === "deactivate"
          ? () => client.PATCH("/api/v1/users/{user_id}", { ...path(user), body: { is_active: false } })
          : () => client.POST("/api/v1/users/{user_id}/logout-everywhere", path(user)),
        action === "deactivate"
          ? { title: "User deactivated", description: "They're logged out and can't log in." }
          : { title: "Logged out everywhere", description: "They need to log in again on every device." }
      );
      if (!saved) return;
      keep(saved);
    }
    setConfirming(null);
  }

  return {
    users,
    loading,
    loadError,
    load,
    busy,
    editing,
    setEditing,
    save,
    reactivate,
    confirming,
    setConfirming,
    confirm,
    issued,
    setIssued,
  };
}
