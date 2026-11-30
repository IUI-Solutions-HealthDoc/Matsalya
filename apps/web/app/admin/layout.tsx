import type { Metadata } from "next";
import { AdminLayoutClient } from "@/components/layout/admin-shell";

// The admin's own tab title (each page then names itself, e.g. "Treatments · Matsalya Admin") and
// never in search results, on top of robots.txt keeping crawlers out of /admin.
export const metadata: Metadata = {
  title: { absolute: "Matsalya Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
