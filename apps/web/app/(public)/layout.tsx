import React from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { MobileActionBar } from "@/components/layout/mobile-action-bar";
import { CallClickTracker } from "@/components/common/call-click-tracker";
import { SkipLink } from "@/components/common/skip-link";
import { getSiteSettings } from "@/lib/site";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink">
      <SkipLink />
      <Navbar settings={settings} />
      {/* Bottom padding on mobile keeps content clear of the fixed action bar */}
      <main id="main" tabIndex={-1} className="flex-1 pb-16 outline-none md:pb-0">
        {children}
      </main>
      <Footer settings={settings} />
      <MobileActionBar settings={settings} />
      <CallClickTracker />
    </div>
  );
}
