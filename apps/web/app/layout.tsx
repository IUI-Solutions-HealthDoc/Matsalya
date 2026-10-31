import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    template: "%s | Matsalya IVF Hospital",
    default: "Matsalya IVF Hospital — Accessible & World-Class Fertility Care",
  },
  description:
    "Leading fertility hospital specializing in advanced embryology, ethical IVF, and transparent clinical care.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
