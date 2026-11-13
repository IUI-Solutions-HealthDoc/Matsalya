"use client";

import React from "react";
import { KeyRound } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export function SecuritySettingsCard() {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg font-semibold">Account Security & Password</CardTitle>
        </div>
        <CardDescription>
          Update your hospital staff password. Changing your password invalidates other active sessions across devices.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChangePasswordForm submitButtonText="Update Password" />
      </CardContent>
    </Card>
  );
}
