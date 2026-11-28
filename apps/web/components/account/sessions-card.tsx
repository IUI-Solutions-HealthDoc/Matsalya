"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface SessionsCardProps {
  busy: boolean;
  onLogoutEverywhere: () => void;
}

export function SessionsCard({ busy, onLogoutEverywhere }: SessionsCardProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <LogOut className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg font-semibold">Log out everywhere</CardTitle>
        </div>
        <CardDescription>
          Ends your logins on every device, including this one. Use it if you left yourself logged in somewhere or
          think someone else has your password.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" className="h-10" onClick={() => setConfirming(true)} disabled={busy}>
          Log out everywhere
        </Button>
      </CardContent>

      <ConfirmDialog
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={onLogoutEverywhere}
        title="Log out everywhere?"
        description="Every device you're logged in on is logged out, including this one. Your password stays the same."
        confirmLabel="Log out everywhere"
        isLoading={busy}
      />
    </Card>
  );
}
