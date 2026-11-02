import Link from "next/link";
import React from "react";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-ink">
      {/* Floating Pill Navbar */}
      <nav className="sticky top-3 z-50 px-4 md:px-6">
        <div className="mx-auto max-w-[1100px] flex items-center justify-between gap-4 rounded-full border border-line bg-white/90 px-5 py-2.5 shadow-sm backdrop-blur-md">
          {/* Brand Logo & Name */}
          <Link href="/" className="flex items-center gap-2.5 font-bold text-xl text-rose">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blush text-rose font-bold text-lg">
              M
            </span>
            <span>Matsalya</span>
          </Link>

          {/* Center Navigation Links */}
          <div className="hidden lg:flex items-center gap-6 text-sm font-semibold text-ink">
            <Link href="/treatments" className="hover:text-rose transition-colors">
              Treatments
            </Link>
            <Link href="/second-opinion" className="hover:text-rose transition-colors">
              Second Opinion
            </Link>
            <Link href="/success-stories" className="hover:text-rose transition-colors">
              Stories
            </Link>
            <Link href="/facility" className="hover:text-rose transition-colors">
              Facility
            </Link>
            <Link href="/about" className="hover:text-rose transition-colors">
              About
            </Link>
            <Link href="/faqs" className="hover:text-rose transition-colors">
              FAQs
            </Link>
            <Link href="/blog" className="hover:text-rose transition-colors">
              Blog
            </Link>
            <Link href="/contact" className="hover:text-rose transition-colors">
              Contact
            </Link>
          </div>

          {/* Right Action CTA & Phone */}
          <div className="flex items-center gap-3">
            <a
              href="tel:+919876543210"
              className="hidden sm:inline-block text-sm font-bold text-rose px-2 hover:underline"
            >
              +91 98765 43210
            </a>
            <Link
              href="/contact"
              className="rounded-full bg-rose px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rose-hover transition-colors"
            >
              Book Consultation
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Page Content */}
      <main className="flex-1 pb-16 md:pb-0">{children}</main>

      {/* Footer */}
      <footer className="bg-wine text-[#F0D3E0] pt-14 pb-8 mt-16">
        <div className="mx-auto max-w-[1120px] px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-10">
            {/* Hospital Identity & Address */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-rose font-bold text-xl">
                  M
                </span>
                <span className="font-bold text-2xl text-white">Matsalya</span>
              </div>
              <p className="text-sm leading-relaxed text-[#D9B3C6]">
                24 Rosewood Avenue, Sector 18, Noida 201301<br />
                OPD: Monday to Saturday, 9:00 AM – 6:00 PM (IST)<br />
                care@matsalya.com • +91 98765 43210<br />
                <span className="inline-block mt-2 font-mono text-xs text-white/90">
                  ART Registration No: ART-0000-2026
                </span>
              </p>
            </div>

            {/* Treatments & Services */}
            <div>
              <h4 className="font-bold text-sm text-white mb-3">Treatments</h4>
              <ul className="space-y-2 text-sm text-[#D9B3C6]">
                <li><Link href="/treatments" className="hover:text-white transition-colors">IVF &amp; ICSI</Link></li>
                <li><Link href="/treatments" className="hover:text-white transition-colors">IUI Treatment</Link></li>
                <li><Link href="/treatments" className="hover:text-white transition-colors">Fertility Evaluation</Link></li>
                <li><Link href="/second-opinion" className="hover:text-white transition-colors">Second Opinion Case Review</Link></li>
              </ul>
            </div>

            {/* Trust & About */}
            <div>
              <h4 className="font-bold text-sm text-white mb-3">About Matsalya</h4>
              <ul className="space-y-2 text-sm text-[#D9B3C6]">
                <li><Link href="/about" className="hover:text-white transition-colors">Our Ethical Philosophy</Link></li>
                <li><Link href="/facility" className="hover:text-white transition-colors">Embryology Lab &amp; Cleanrooms</Link></li>
                <li><Link href="/success-stories" className="hover:text-white transition-colors">Patient Stories</Link></li>
                <li><Link href="/blog" className="hover:text-white transition-colors">Fertility Education Blog</Link></li>
                <li><Link href="/contact" className="hover:text-white transition-colors">Clinic Contact &amp; Hours</Link></li>
              </ul>
            </div>

            {/* Legal & Portals */}
            <div>
              <h4 className="font-bold text-sm text-white mb-3">Support &amp; Legal</h4>
              <ul className="space-y-2 text-sm text-[#D9B3C6]">
                <li><Link href="/faqs" className="hover:text-white transition-colors">Frequently Asked Questions</Link></li>
                <li><Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy &amp; Data Policy</Link></li>
                <li><Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link></li>
                <li><Link href="/admin/login" className="hover:text-white opacity-80 transition-colors">Staff Login Portal</Link></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-[#7D3F5E] pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#D9B3C6]">
            <p>
              © {new Date().getFullYear()} Matsalya IVF Hospital. Treatment outcomes vary from person to person. Information on this site is for educational awareness and does not replace medical consultation.
            </p>
          </div>
        </div>
      </footer>

      {/* Sticky Mobile Action Bar (Call-focused per v5.0 architecture) */}
      <div className="fixed bottom-0 left-0 right-0 z-50 flex h-14 border-t border-line bg-white shadow-lg md:hidden">
        <a
          href="tel:+919876543210"
          className="flex flex-1 items-center justify-center font-bold text-sm text-rose border-r border-line hover:bg-blush transition-colors"
        >
          📞 Call +91 98765 43210
        </a>
        <Link
          href="/contact"
          className="flex flex-1 items-center justify-center font-bold text-sm bg-rose text-white hover:bg-rose-hover transition-colors"
        >
          Book Consultation
        </Link>
      </div>
    </div>
  );
}
