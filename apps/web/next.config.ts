import type { NextConfig } from "next";

// Sent with every page. No other site may show ours in a frame (it would allow clickjacking of
// the admin panel). A full Content-Security-Policy comes later, once tested with Turnstile and fonts.
// It must also allow the Contact page's Google map (frame-src https://www.google.com), or the
// map silently disappears.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; frame-src 'self' https://challenges.cloudflare.com https://www.google.com https://www.youtube-nocookie.com https://player.vimeo.com;",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // HTTPS only, on the live site only: one week for this host, easy to lengthen later
  ...(process.env.VERCEL_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=604800" }]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    remotePatterns: [
      // Local MinIO object storage (Docker)
      {
        protocol: "http",
        hostname: "localhost",
        port: "9000",
        pathname: "/matsalya-media/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "9000",
        pathname: "/matsalya-media/**",
      },
      // Cloudflare R2 Production & Staging
      {
        protocol: "https",
        hostname: "media.matsalya.com",
      },
      {
        protocol: "https",
        hostname: "*.r2.cloudflarestorage.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
    ],
  },
  async rewrites() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
