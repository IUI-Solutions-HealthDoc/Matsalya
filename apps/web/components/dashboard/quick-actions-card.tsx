"use client";

import React from "react";
import Link from "next/link";
import { Plus, Inbox, Upload, Settings, ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/use-auth";
import { PERMISSIONS } from "@/lib/permissions";

export function QuickActionsCard() {
  const { can } = useAuth();
  const actions = [
    {
      title: "Write a blog post",
      desc: "Draft clinical advice or patient education",
      icon: Plus,
      href: "/admin/blog",
      permission: PERMISSIONS.content,
    },
    {
      title: "Review enquiries",
      desc: "Manage patient consultation requests",
      icon: Inbox,
      href: "/admin/enquiries",
      permission: PERMISSIONS.enquiries,
    },
    {
      title: "Upload media",
      desc: "Add clinic imagery or compliance docs",
      icon: Upload,
      href: "/admin/media",
      permission: PERMISSIONS.media,
    },
    {
      title: "Hospital settings",
      desc: "Contact, OPD timings, accreditations",
      icon: Settings,
      href: "/admin/settings",
      permission: PERMISSIONS.settings,
    },
  ].filter((action) => can(action.permission));

  return (
    <Card className="p-6 bg-white border shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-bold text-foreground">Quick actions</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Common clinic management tasks
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
        {actions.map((act, idx) => {
          const Icon = act.icon;
          return (
            <Link key={idx} href={act.href} className="block group">
              <div className="flex items-center justify-between p-3 rounded-lg border border-border/60 hover:border-primary/40 hover:bg-muted/30 transition-all">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors block">
                      {act.title}
                    </span>
                    <span className="text-[11px] text-muted-foreground block">
                      {act.desc}
                    </span>
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground/60 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

