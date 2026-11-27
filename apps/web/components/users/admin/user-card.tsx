"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { roleLabel } from "@/lib/permissions";
import type { StaffUser, UserAction } from "./use-user-admin";

interface UserCardProps {
  user: StaffUser;
  isMe: boolean;
  busy: boolean;
  onEdit: () => void;
  onAction: (action: UserAction) => void;
  onReactivate: () => void;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export function UserCard({ user, isMe, busy, onEdit, onAction, onReactivate }: UserCardProps) {
  return (
    <article className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-semibold text-foreground">
            {user.full_name || "(no name)"} {isMe && <span className="font-normal text-muted-foreground">(you)</span>}
          </p>
          <p className="break-all text-sm text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge>{roleLabel(user.role)}</Badge>
          {!user.is_active && <Badge variant="destructive">Deactivated</Badge>}
          {user.is_active && user.must_change_password && <Badge variant="muted">Temporary password</Badge>}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {user.last_login_at ? `Last login ${when(user.last_login_at)}` : "Never logged in"} · Added{" "}
        {when(user.created_at)}
      </p>

      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        <Button variant="outline" size="sm" className="h-9" onClick={onEdit} disabled={busy}>
          Edit
        </Button>
        {/* Your own password and sessions: Change password and Log out, in your menu */}
        {!isMe && user.is_active && (
          <>
            <Button variant="outline" size="sm" className="h-9" onClick={() => onAction("reset")} disabled={busy}>
              Reset password
            </Button>
            <Button variant="outline" size="sm" className="h-9" onClick={() => onAction("logout")} disabled={busy}>
              Log out everywhere
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-destructive"
              onClick={() => onAction("deactivate")}
              disabled={busy}
            >
              Deactivate
            </Button>
          </>
        )}
        {!user.is_active && (
          <Button size="sm" className="h-9" onClick={onReactivate} disabled={busy}>
            Reactivate
          </Button>
        )}
      </div>
    </article>
  );
}
