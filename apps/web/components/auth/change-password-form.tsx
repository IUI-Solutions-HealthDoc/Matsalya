"use client";

import React, { useState } from "react";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import { PasswordField } from "@/components/auth/password-field";

interface ChangePasswordFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
  submitButtonText?: string;
  showCancelButton?: boolean;
  currentLabel?: string;
}

export function ChangePasswordForm({
  onSuccess,
  onCancel,
  submitButtonText = "Update Password",
  showCancelButton = false,
  currentLabel = "Current Password",
}: ChangePasswordFormProps) {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const resetForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!currentPassword) {
      setError("Please enter your current password.");
      return;
    }

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword === currentPassword) {
      setError("New password cannot be identical to your current password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error: apiError, response } = await client.POST(
        "/api/v1/auth/change-password",
        {
          body: {
            current_password: currentPassword,
            new_password: newPassword,
          },
        }
      );

      if (response.ok && data && data.data) {
        setSuccessMessage("Password changed successfully. Other active sessions have been revoked.");
        toast({
          title: "Password Updated",
          description: "Your administrator password was updated successfully.",
          variant: "success",
        });
        resetForm();
        if (onSuccess) {
          onSuccess();
        }
      } else {
        const errorDetail = apiErrorMessage(
          apiError,
          "Failed to update password.",
          response
        );
        setError(errorDetail);
        toast({
          title: "Update Failed",
          description: errorDetail,
          variant: "destructive",
        });
      }
    } catch {
      setError("A network error occurred while updating your password.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-primary/30 bg-primary/10 p-3 text-xs text-primary leading-relaxed"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
        <PasswordField
          id="form-current-password"
          label={currentLabel}
          placeholder={`Enter ${currentLabel.toLowerCase()}`}
          value={currentPassword}
          onChange={setCurrentPassword}
          showPassword={showCurrent}
          onToggleShowPassword={() => setShowCurrent(!showCurrent)}
          autoComplete="current-password"
          disabled={isLoading}
        />

        <PasswordField
          id="form-new-password"
          label="New Password"
          placeholder="Enter new password (min. 8 characters)"
          value={newPassword}
          onChange={setNewPassword}
          showPassword={showNew}
          onToggleShowPassword={() => setShowNew(!showNew)}
          autoComplete="new-password"
          disabled={isLoading}
        />

        <PasswordField
          id="form-confirm-password"
          label="Confirm New Password"
          placeholder="Repeat new password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          showPassword={showConfirm}
          onToggleShowPassword={() => setShowConfirm(!showConfirm)}
          autoComplete="new-password"
          disabled={isLoading}
        />

        <div className="pt-2 flex items-center justify-end gap-2.5">
          {showCancelButton && onCancel && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              disabled={isLoading}
              className="rounded-xl px-4 cursor-pointer"
            >
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            disabled={isLoading}
            variant="primary"
            size="sm"
            className="font-semibold rounded-xl px-5 shadow-xs cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Updating Password...
              </>
            ) : (
              submitButtonText
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
