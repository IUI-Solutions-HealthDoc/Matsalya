"use client";

import React from "react";
import { KeyRound } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ isOpen, onClose }: ChangePasswordModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-primary" />
          <span>Change Account Password</span>
        </div>
      }
      description="Update your administrator password. Other active sessions across devices will be revoked."
      size="sm"
    >
      <ChangePasswordForm
        onSuccess={() => {
          setTimeout(() => {
            onClose();
          }, 1200);
        }}
        onCancel={onClose}
        showCancelButton
        submitButtonText="Update Password"
      />
    </Modal>
  );
}
