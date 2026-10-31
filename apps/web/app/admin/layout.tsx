import Link from "next/link";
import React from "react";

const navigationItems = [
  { name: "Dashboard", href: "/admin", icon: "📊" },
  { name: "Inquiries", href: "/admin/enquiries", icon: "📥" },
  { name: "Treatments", href: "/admin/treatments", icon: "🔬" },
  { name: "Patient Stories", href: "/admin/stories", icon: "🌟" },
  { name: "Success Rates", href: "/admin/success-rates", icon: "📈" },
  { name: "Blog Posts", href: "/admin/blog", icon: "📝" },
  { name: "FAQs", href: "/admin/faqs", icon: "❓" },
  { name: "Static Pages", href: "/admin/pages", icon: "📄" },
  { name: "Media Library", href: "/admin/media", icon: "🖼️" },
  { name: "Site Stats", href: "/admin/stats", icon: "🔢" },
  { name: "Site Settings", href: "/admin/settings", icon: "⚙️" },
  { name: "Users", href: "/admin/users", icon: "👥" },
  { name: "Audit Log", href: "/admin/audit-log", icon: "🛡️" },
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
          <div className="mb-6 px-3 py-2">
            <h2 className="text-lg font-bold text-primary">Matsalya Admin</h2>
            <p className="text-xs text-muted-foreground">Hospital Management Portal</p>
          </div>
          <nav className="space-y-1">
            {navigationItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                <span>{item.icon}</span>
                <span>{item.name}</span>
              </Link>
            ))}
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

