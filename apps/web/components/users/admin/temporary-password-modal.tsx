"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { StaffUser } from "./use-user-admin";

interface TemporaryPasswordModalProps {
  user: StaffUser;
  password: string;
  onClose: () => void;
}

/** Shows a temporary password once. It isn't kept anywhere, so it can't be shown again. */
export function TemporaryPasswordModal({ user, password, onClose }: TemporaryPasswordModalProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      setCopied(false); // e.g. the browser blocked it: the password can still be selected and copied
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="sm"
      title="Temporary password"
      description={`For ${user.full_name || user.email}. Pass it on privately; they'll choose their own when they log in.`}
      footer={
        <div className="flex justify-end">
          <Button onClick={onClose}>Done</Button>
        </div>
      }
    >
      <div className="space-y-3 text-sm">
        <div className="flex min-w-0 items-center gap-2">
          <code className="min-w-0 flex-1 select-all break-all rounded-xl border border-border bg-muted/40 px-3 py-2.5 font-mono text-base text-foreground">
            {password}
          </code>
          <Button variant="outline" className="h-11 shrink-0" onClick={copy} aria-label="Copy password">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          This is the only time it&rsquo;s shown. If it&rsquo;s lost, reset the password to get a new one.
        </p>
      </div>
    </Modal>
  );
}
