"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import React, { useState, useEffect } from "react";
import { Menu, X, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { roleLabel } from "@/lib/permissions";
import { AuthProvider, useAuth } from "@/lib/use-auth";
import { AdminUserMenu } from "@/components/layout/admin-user-menu";
import { ADMIN_NAV, adminPageName, isUnder } from "@/components/layout/admin-nav";
import { AdminPageGuard } from "@/components/layout/admin-page-guard";
import { ChangePasswordModal } from "@/components/auth/change-password-modal";
import { SetOwnPasswordScreen } from "@/components/auth/set-own-password-screen";
import { SkipLink } from "@/components/common/skip-link";

function AdminShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const pathname = usePathname();
  const { user, logout, can } = useAuth();
  // Only the parts this person's role may use
  const navigationItems = ADMIN_NAV.filter((item) => !item.permission || can(item.permission));
  const panelTitle = `Matsalya ${roleLabel(user?.role)}`.trim(); // e.g. "Matsalya Editor"

  // Close mobile drawer whenever route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // A tab title per admin page (e.g. "Treatments · Matsalya Admin"). The admin pages run in the
  // browser, so they can't declare one; Next.js writes the layout's "Matsalya Admin" late on a
  // full load, so the page name is put back whenever the title changes.
  useEffect(() => {
    const wanted = `${adminPageName(pathname)} · Matsalya Admin`;
    const keepTitle = () => {
      if (document.title !== wanted) document.title = wanted;
    };
    keepTitle();
    const watcher = new MutationObserver(keepTitle);
    watcher.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watcher.disconnect();
  }, [pathname]);

  // If on login page, render clean full-screen content without admin shell
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }
  // A temporary password from an Admin must be replaced before anything else
  if (user?.must_change_password) return <SetOwnPasswordScreen />;

  const renderNavLinks = () => (
    <nav className="space-y-1">
      {navigationItems.map((item) => {
        const Icon = item.icon;
        const isActive = isUnder(item, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileMenuOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors group",
              isActive
                ? "bg-primary/10 text-primary font-semibold"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0 transition-colors",
                isActive ? "text-primary" : "text-muted-foreground group-hover:text-primary"
              )}
            />
            <span>{item.name}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-hidden bg-muted/20">
      <SkipLink />
      {/* Mobile Top App Bar (visible on < md screens) */}
      <header className="md:hidden flex items-center justify-between border-b bg-card px-4 py-3 shrink-0 z-30">
        <div className="flex items-center gap-2.5">
          <Image
            src="/favicon.png"
            alt="Matsalya Logo"
            width={28}
            height={28}
            className="h-7 w-7 object-contain shrink-0"
          />
          <div>
            <h2 className="text-sm font-bold text-primary leading-none">{panelTitle}</h2>
            <p className="text-[10px] text-muted-foreground mt-0.5">Hospital Management</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-1.5 rounded-md text-muted-foreground hover:bg-muted focus:outline-none"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer Overlay Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Slide-Out Drawer */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 bg-card border-r shadow-2xl flex flex-col justify-between p-4 transition-transform duration-300 ease-in-out md:hidden",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div>
          <div className="mb-6 px-3 py-2 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Image
                src="/favicon.png"
                alt="Matsalya Logo"
                width={32}
                height={32}
                className="h-8 w-8 object-contain shrink-0"
              />
              <div>
                <h2 className="text-base font-bold text-primary leading-tight">{panelTitle}</h2>
                <p className="text-[11px] text-muted-foreground">Hospital Management</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-1 text-muted-foreground hover:text-foreground"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          {renderNavLinks()}
        </div>

        <div className="border-t pt-4 space-y-2">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground hover:text-foreground rounded-md hover:bg-muted"
          >
            <span>View Live Site</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <AdminUserMenu
            user={user}
            onLogout={logout}
            onChangePassword={() => setIsPasswordModalOpen(true)}
          />
        </div>
      </aside>

      {/* Desktop Sidebar Shell (hidden on mobile, visible on md+ screens) */}
      <aside className="hidden md:flex w-64 border-r bg-card flex-col justify-between p-4 shrink-0 h-full overflow-y-auto">
        <div>
          <div className="mb-6 px-3 py-2 flex items-center gap-3">
            <Image
              src="/favicon.png"
              alt="Matsalya Logo"
              width={36}
              height={36}
              className="h-9 w-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-base font-bold text-primary leading-tight">{panelTitle}</h2>
              <p className="text-[11px] text-muted-foreground">Hospital Management</p>
            </div>
          </div>
          {renderNavLinks()}
        </div>

        <div className="border-t pt-4 space-y-2">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground hover:text-foreground rounded-md hover:bg-muted"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>View Live Site</span>
          </Link>
          <AdminUserMenu
            user={user}
            onLogout={logout}
            onChangePassword={() => setIsPasswordModalOpen(true)}
          />
        </div>
      </aside>

      {/* Main Content Area: Standardized spacing & fluid responsive bounds */}
      <main id="main" tabIndex={-1} className="flex-1 overflow-y-auto min-w-0 p-4 sm:p-6 md:p-8 outline-none [scrollbar-width:thin]">
        <div className="w-full max-w-7xl">
          <AdminPageGuard>{children}</AdminPageGuard>
        </div>
      </main>

      {/* Standalone Change Password Modal accessible anywhere from admin */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </div>
  );
}

/** The admin panel around every /admin page: login state, menu, page guard. */
export function AdminLayoutClient({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AdminShell>{children}</AdminShell>
    </AuthProvider>
  );
}
