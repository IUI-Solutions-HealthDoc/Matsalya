"use client";

import { ProfileCard } from "@/components/account/profile-card";
import { SessionsCard } from "@/components/account/sessions-card";
import { useMyAccount } from "@/components/account/use-my-account";
import { SecuritySettingsCard } from "@/components/settings/security-settings-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/use-auth";

/** Every staff member's own page: their details, password and logins. */
export default function MyAccountPage() {
  const { user } = useAuth();
  const account = useMyAccount();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">My account</h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Your details, password and logins.</p>
      </div>

      {user ? (
        <ProfileCard key={user.full_name} user={user} saving={account.busy} onSaveName={account.saveName} />
      ) : (
        <Skeleton className="h-56 rounded-xl" />
      )}
      <SecuritySettingsCard />
      <SessionsCard busy={account.busy} onLogoutEverywhere={account.logoutEverywhere} />
    </div>
  );
}
