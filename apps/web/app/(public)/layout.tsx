import Link from "next/link";
import React from "react";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Header & Navbar */}
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="font-bold text-xl text-primary">
            Matsalya IVF
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <Link href="/treatments" className="hover:text-primary transition-colors">
              Treatments
            </Link>
            <Link href="/second-opinion" className="hover:text-primary transition-colors">
              Second Opinion
            </Link>
            <Link href="/success-stories" className="hover:text-primary transition-colors">
              Stories
            </Link>
            <Link href="/success-rates" className="hover:text-primary transition-colors">
              Success Rates
            </Link>
            <Link href="/facility" className="hover:text-primary transition-colors">
              Facility
            </Link>
            <Link href="/about" className="hover:text-primary transition-colors">
              About
            </Link>
            <Link href="/faqs" className="hover:text-primary transition-colors">
              FAQs
            </Link>
            <Link href="/blog" className="hover:text-primary transition-colors">
              Blog
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/book-appointment"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
            >
              Book Consultation
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 pb-16 md:pb-0">{children}</main>

      {/* Footer */}
      <footer className="border-t bg-muted/40 py-8">
        <div className="container flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} Matsalya IVF Hospital. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy-policy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms & Conditions
            </Link>
            <Link href="/admin/login" className="hover:underline opacity-70">
              Staff Portal
            </Link>
          </div>
        </div>
      </footer>

      {/* Sticky Mobile Action Bar (Section 6.1 #4) */}
      <div className="fixed bottom-0 left-0 right-0 z-50 flex h-14 border-t bg-background md:hidden">
        <a
          href="tel:+910000000000"
          className="flex flex-1 items-center justify-center font-medium text-sm border-r text-primary"
        >
          📞 Call Hospital
        </a>
        <a
          href="https://wa.me/910000000000"
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 items-center justify-center font-medium text-sm bg-primary text-primary-foreground"
        >
          💬 WhatsApp
        </a>
      </div>
    </div>
  );
}

