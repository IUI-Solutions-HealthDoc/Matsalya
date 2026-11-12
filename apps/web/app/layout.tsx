import type { Metadata } from "next";
import { ToastProvider } from "@/components/ui/toast";
import { getSiteSettings } from "@/lib/site";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const hospitalName = settings.hospital_name || "Matsalya IVF Hospital";
  const defaultTitle =
    settings.seo_defaults?.meta_title ||
    `${hospitalName} — Accessible & World-Class Fertility Care`;
  const defaultDesc =
    settings.seo_defaults?.meta_description ||
    "Leading fertility hospital specializing in advanced embryology, ethical IVF, and transparent clinical care.";

  // Use uploaded favicon, or fallback to uploaded logo, or default static icon
  const rawFaviconUrl = settings.favicon_media?.url || settings.logo_media?.url;
  const version = settings.updated_at
    ? new Date(settings.updated_at).getTime()
    : Date.now();
  const faviconUrl = rawFaviconUrl
    ? `${rawFaviconUrl}${rawFaviconUrl.includes("?") ? "&" : "?"}v=${version}`
    : `/favicon.png?v=${version}`;

  return {
    title: {
      template: `%s | ${hospitalName}`,
      default: defaultTitle,
    },
    description: defaultDesc,
    icons: {
      icon: [
        {
          url: faviconUrl,
          sizes: "any",
        },
      ],
      apple: [
        {
          url: faviconUrl,
        },
      ],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
