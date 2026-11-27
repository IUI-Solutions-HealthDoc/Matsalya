"use client";

import { Plus } from "lucide-react";
import { TemporaryPasswordModal } from "@/components/users/admin/temporary-password-modal";
import { UserCard } from "@/components/users/admin/user-card";
import { UserFormModal } from "@/components/users/admin/user-form-modal";
import { useUserAdmin, type UserAction } from "@/components/users/admin/use-user-admin";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/use-auth";

const CONFIRM: Record<UserAction, { title: string; description: string; label: string; destructive: boolean }> = {
  deactivate: {
    title: "Deactivate this user?",
    description: "They're logged out at once and can't log in. Their history stays; you can reactivate them later.",
    label: "Deactivate",
    destructive: true,
  },
  reset: {
    title: "Reset their password?",
    description: "They're logged out everywhere and get a new temporary password, which you'll see once.",
    label: "Reset password",
    destructive: false,
  },
  logout: {
    title: "Log them out everywhere?",
    description: "Every device they're logged in on is logged out. Their password stays the same.",
    label: "Log out everywhere",
    destructive: false,
  },
};

export default function AdminUsersPage() {
  const admin = useUserAdmin();
  const { user: me } = useAuth();
  const confirming = admin.confirming && CONFIRM[admin.confirming.action];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Users</h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Staff who can log in to the admin panel, and what their role lets them do.
          </p>
        </div>
        <Button className="h-10" onClick={() => admin.setEditing("new")}>
          <Plus className="h-4 w-4" />
          Add user
        </Button>
      </div>

      {admin.loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <span>{admin.loadError}</span>
          <Button variant="outline" size="sm" className="h-9" onClick={admin.load}>
            Try again
          </Button>
        </div>
      )}

      {admin.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-3">
          {admin.users.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              isMe={user.id === me?.id}
              busy={admin.busy}
              onEdit={() => admin.setEditing(user)}
              onAction={(action) => admin.setConfirming({ user, action })}
              onReactivate={() => admin.reactivate(user)}
            />
          ))}
        </div>
      )}

      {admin.editing && (
        <UserFormModal
          user={admin.editing === "new" ? null : admin.editing}
          isMe={admin.editing !== "new" && admin.editing.id === me?.id}
          saving={admin.busy}
          onClose={() => admin.setEditing(null)}
          onSave={admin.save}
        />
      )}

      <ConfirmDialog
        isOpen={confirming !== null}
        onClose={() => admin.setConfirming(null)}
        onConfirm={admin.confirm}
        title={confirming?.title ?? ""}
        description={confirming?.description ?? ""}
        confirmLabel={confirming?.label}
        isDestructive={confirming?.destructive}
        isLoading={admin.busy}
      />

      {admin.issued && (
        <TemporaryPasswordModal
          user={admin.issued.user}
          password={admin.issued.password}
          onClose={() => admin.setIssued(null)}
        />
      )}
    </div>
  );
}
