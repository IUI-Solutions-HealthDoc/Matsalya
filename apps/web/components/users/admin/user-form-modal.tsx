"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ROLES, roleLabel } from "@/lib/permissions";
import type { NewUser, StaffUser } from "./use-user-admin";

interface UserFormModalProps {
  user: StaffUser | null; // null = adding a new user
  isMe: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (body: NewUser) => void;
}

export function UserFormModal({ user, isMe, saving, onClose, onSave }: UserFormModalProps) {
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState(user?.role ?? "editor");
  const incomplete = !fullName.trim() || !email.trim();

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={user ? "Edit user" : "Add user"}
      description={
        user
          ? "Changing someone's role logs them out everywhere, so they start again with the right menu."
          : "You'll get a temporary password to pass on. They must change it when they first log in."
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={saving || incomplete}>
            {saving ? "Saving..." : user ? "Save" : "Add user"}
          </Button>
        </div>
      }
    >
      <form
        id="user-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ full_name: fullName.trim(), email: email.trim(), role });
        }}
        className="space-y-4 text-sm"
      >
        <Field label="Name" htmlFor="user-name">
          <Input id="user-name" value={fullName} maxLength={255} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Email" htmlFor="user-email" hint="They log in with this.">
          <Input
            id="user-email"
            type="email"
            value={email}
            maxLength={255}
            autoComplete="off"
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Role" htmlFor="user-role" hint={isMe ? "You can't change your own role." : undefined}>
          <select
            id="user-role"
            value={role}
            disabled={isMe}
            onChange={(e) => setRole(e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>
        </Field>
      </form>
    </Modal>
  );
}
