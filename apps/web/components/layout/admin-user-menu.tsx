"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { KeyRound, LogOut, MoreVertical, ShieldCheck, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { User } from "@/lib/use-auth";
import { roleLabel } from "@/lib/permissions";

interface AdminUserMenuProps {
  user: User | null;
  onLogout: () => void;
  onChangePassword: () => void;
  className?: string;
}

export function AdminUserMenu({
  user,
  onLogout,
  onChangePassword,
  className,
}: AdminUserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const displayName = user?.full_name || user?.email || "Hospital Admin";
  const userInitial = (displayName[0] || "A").toUpperCase();
  const roleDisplay = roleLabel(user?.role);

  return (
    <div ref={menuRef} className={cn("relative w-full", className)}>
      {/* Popover Action Menu */}
      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border border-border bg-white shadow-2xl ring-1 ring-black/5 p-1.5 z-50 animate-in fade-in-0 slide-in-from-bottom-2 duration-150"
        >
          <div className="px-2.5 py-1.5 border-b border-border/50 mb-1">
            <p className="text-xs font-semibold text-foreground truncate">{displayName}</p>
            <p className="text-[10px] text-muted-foreground truncate">{user?.email || "admin@matsalya.com"}</p>
          </div>

          <Link
            href="/admin/account"
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <UserRound className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>My account</span>
          </Link>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              onChangePassword();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer text-left"
          >
            <KeyRound className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>Change Password</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              onLogout();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer text-left"
          >
            <LogOut className="h-3.5 w-3.5 text-destructive shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      )}

      {/* Main User Card Trigger */}
      <div className="flex items-center justify-between rounded-xl bg-muted/40 hover:bg-muted/60 border border-border/60 p-2 text-xs transition-colors">
        <div className="flex items-center gap-2.5 min-w-0 pr-1">
          <div className="h-8 w-8 rounded-full bg-primary text-primary-foreground font-bold flex items-center justify-center shrink-0 shadow-xs text-xs">
            {userInitial}
          </div>
          <div className="min-w-0">
            <p
              className="text-xs font-semibold text-foreground truncate max-w-[110px]"
              title={displayName}
            >
              {displayName}
            </p>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <ShieldCheck className="h-2.5 w-2.5 text-primary" />
              <span>{roleDisplay}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted focus:outline-none transition-colors shrink-0 cursor-pointer",
            isOpen && "bg-muted text-foreground"
          )}
          aria-expanded={isOpen}
          aria-haspopup="true"
          title="Account Actions"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

