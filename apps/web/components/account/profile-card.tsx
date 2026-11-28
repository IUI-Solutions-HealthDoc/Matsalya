"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { roleLabel } from "@/lib/permissions";
import type { User } from "@/lib/use-auth";

interface ProfileCardProps {
  user: User;
  saving: boolean;
  onSaveName: (fullName: string) => void;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export function ProfileCard({ user, saving, onSaveName }: ProfileCardProps) {
  const [fullName, setFullName] = useState(user.full_name ?? "");
  const name = fullName.trim();
  const unchanged = name === (user.full_name ?? "");

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <UserRound className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg font-semibold">Your details</CardTitle>
        </div>
        <CardDescription>You can change your name. An Admin changes your email or role.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveName(name);
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1">
            <Field label="Name" htmlFor="my-name">
              <Input id="my-name" value={fullName} maxLength={255} onChange={(e) => setFullName(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" className="h-10" disabled={saving || !name || unchanged}>
            {saving ? "Saving..." : "Save name"}
          </Button>
        </form>

        <dl className="grid grid-cols-1 gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <Detail label="Email" value={user.email} />
          <Detail label="Role" value={roleLabel(user.role)} />
          <Detail label="Last login" value={user.last_login_at ? when(user.last_login_at) : "—"} />
          <Detail label="Account created" value={when(user.created_at)} />
        </dl>
      </CardContent>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-all font-medium text-foreground">{value}</dd>
    </div>
  );
}
