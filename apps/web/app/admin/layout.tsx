import Link from "next/link";
import Image from "next/image";
import React from "react";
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
} from "lucide-react";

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

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-muted/20">
      {/* Sidebar Shell */}
      <aside className="w-64 border-r bg-card flex flex-col justify-between p-4">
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
          <nav className="space-y-1">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
                >
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t pt-4 space-y-2">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
          >
            ↗ View Live Site
          </Link>
          <div className="px-3 py-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>Role: Admin</span>
            <button className="text-destructive hover:underline font-medium">
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-8 overflow-y-auto">{children}</main>
    </div>
  );
}
