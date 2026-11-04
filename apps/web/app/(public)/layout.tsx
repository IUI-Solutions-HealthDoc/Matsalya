import React from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { MobileActionBar } from "@/components/layout/mobile-action-bar";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-ink">
      <Navbar />
      {/* Bottom padding on mobile keeps content clear of the fixed action bar */}
      <main className="flex-1 pb-16 md:pb-0">{children}</main>
      <Footer />
      <MobileActionBar />
    </div>
  );
}
