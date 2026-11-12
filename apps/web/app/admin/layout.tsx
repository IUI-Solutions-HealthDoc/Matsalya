"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import React, { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Inbox,
  Stethoscope,
  HeartHandshake,
  BookOpen,
  HelpCircle,
  FileText,
  Image as ImageIcon,
  BarChart3,
  Settings,
  Menu,
  X,
  ExternalLink,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthProvider, useAuth } from "@/lib/use-auth";

const navigationItems = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Inquiries", href: "/admin/enquiries", icon: Inbox },
  { name: "Treatments", href: "/admin/treatments", icon: Stethoscope },
  { name: "Patient Stories", href: "/admin/stories", icon: HeartHandshake },
  { name: "Blog Posts", href: "/admin/blog", icon: BookOpen },
  { name: "FAQs", href: "/admin/faqs", icon: HelpCircle },
  { name: "Static Pages", href: "/admin/pages", icon: FileText },
  { name: "Media Library", href: "/admin/media", icon: ImageIcon },
  { name: "Site Stats", href: "/admin/stats", icon: BarChart3 },
  { name: "Site Settings", href: "/admin/settings", icon: Settings },
];

function AdminShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const { user, logout } = useAuth();

  // Close mobile drawer whenever route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // If on login page, render clean full-screen content without admin shell
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const renderNavLinks = () => (
    <nav className="space-y-1">
      {navigationItems.map((item) => {
        const Icon = item.icon;
        const isActive =
          pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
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
            <h2 className="text-sm font-bold text-primary leading-none">Matsalya Admin</h2>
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
                <h2 className="text-base font-bold text-primary leading-tight">Matsalya Admin</h2>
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
          <div className="px-3 py-2 rounded-lg bg-muted/40 border border-line/60 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <UserIcon className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground truncate max-w-[120px]">
                  {user?.full_name || user?.email || "Admin"}
                </p>
                <p className="text-[10px] text-muted-foreground capitalize">{user?.role || "admin"}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="text-destructive hover:underline font-medium text-xs flex items-center gap-1 shrink-0 ml-2"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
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
              <h2 className="text-base font-bold text-primary leading-tight">Matsalya Admin</h2>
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
          <div className="px-3 py-2 rounded-lg bg-muted/40 border border-line/60 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <UserIcon className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate max-w-[110px]" title={user?.email || "Admin"}>
                  {user?.full_name || user?.email || "Admin"}
                </p>
                <p className="text-[10px] text-muted-foreground capitalize">{user?.role || "admin"}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="text-destructive hover:underline font-medium text-xs flex items-center gap-1 shrink-0 ml-2"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area: Standardized spacing & fluid responsive bounds */}
      <main className="flex-1 overflow-y-auto min-w-0 p-4 sm:p-6 md:p-8">
        <div className="w-full max-w-7xl">{children}</div>
      </main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AdminShell>{children}</AdminShell>
    </AuthProvider>
  );
}
