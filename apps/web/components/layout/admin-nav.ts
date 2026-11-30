import {
  LayoutDashboard,
  Inbox,
  Stethoscope,
  HeartHandshake,
  MessageSquareQuote,
  BookOpen,
  HelpCircle,
  FileText,
  Image as ImageIcon,
  BarChart3,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { PERMISSIONS, type Permission } from "@/lib/permissions";

export interface AdminNavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  /** Needed to see the item and open its pages; none = every logged-in staff member. */
  permission?: Permission;
}

export const ADMIN_NAV: AdminNavItem[] = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Inquiries", href: "/admin/enquiries", icon: Inbox, permission: PERMISSIONS.enquiries },
  { name: "Treatments", href: "/admin/treatments", icon: Stethoscope, permission: PERMISSIONS.content },
  { name: "Patient Stories", href: "/admin/stories", icon: HeartHandshake, permission: PERMISSIONS.content },
  { name: "Reviews", href: "/admin/reviews", icon: MessageSquareQuote, permission: PERMISSIONS.reviews },
  { name: "Blog Posts", href: "/admin/blog", icon: BookOpen, permission: PERMISSIONS.content },
  { name: "FAQs", href: "/admin/faqs", icon: HelpCircle, permission: PERMISSIONS.content },
  { name: "Static Pages", href: "/admin/pages", icon: FileText, permission: PERMISSIONS.content },
  { name: "Media Library", href: "/admin/media", icon: ImageIcon, permission: PERMISSIONS.media },
  { name: "Site Stats", href: "/admin/stats", icon: BarChart3, permission: PERMISSIONS.content },
  { name: "Site Settings", href: "/admin/settings", icon: Settings, permission: PERMISSIONS.settings },
  { name: "Users", href: "/admin/users", icon: Users, permission: PERMISSIONS.users },
];

/** Whether `pathname` is this item's page or one below it (e.g. /admin/blog/new). */
export function isUnder(item: AdminNavItem, pathname: string): boolean {
  if (item.href === "/admin") return pathname === "/admin";
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/** A short name for the browser tab: the menu item a page belongs to, or a few fixed pages. */
export function adminPageName(pathname: string): string {
  if (pathname === "/admin/login") return "Log in";
  if (pathname === "/admin/account") return "My account";
  return ADMIN_NAV.find((item) => isUnder(item, pathname))?.name ?? "Admin";
}

/** The key a page needs, from the menu item it belongs to. */
export function permissionFor(pathname: string): Permission | undefined {
  return ADMIN_NAV.find((item) => isUnder(item, pathname))?.permission;
}
