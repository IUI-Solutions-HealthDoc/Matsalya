import React from "react";
import type { SocialLinks } from "@/components/settings/types";

interface FooterSocialsProps {
  socialLinks?: SocialLinks | null;
}

export function FooterSocials({ socialLinks }: FooterSocialsProps) {
  const socials = [
    {
      key: "facebook",
      label: "Facebook",
      href: socialLinks?.facebook || "https://facebook.com",
      colorClass: "bg-sky-400 hover:bg-sky-500 shadow-sky-400/20",
      svg: (
        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      ),
    },
    {
      key: "youtube",
      label: "YouTube",
      href: socialLinks?.youtube || "https://youtube.com",
      colorClass: "bg-rose-500 hover:bg-rose-600 shadow-rose-500/20",
      svg: (
        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19.1c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.43z M9.75 15.02l5.75-3.27-5.75-3.27v6.54z" />
        </svg>
      ),
    },
    {
      key: "instagram",
      label: "Instagram",
      href: socialLinks?.instagram || "https://instagram.com",
      colorClass: "bg-pink-500 hover:bg-pink-600 shadow-pink-500/20",
      svg: (
        <svg className="h-3.5 w-3.5 fill-none stroke-current stroke-2" viewBox="0 0 24 24" aria-hidden="true">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      ),
    },
    {
      key: "linkedin",
      label: "LinkedIn",
      href: socialLinks?.linkedin || "https://linkedin.com",
      colorClass: "bg-sky-500 hover:bg-sky-600 shadow-sky-500/20",
      svg: (
        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
        </svg>
      ),
    },
    {
      key: "twitter",
      label: "X (Twitter)",
      href: socialLinks?.twitter || "https://x.com",
      colorClass: "bg-sky-400 hover:bg-sky-500 shadow-sky-400/20",
      svg: (
        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-bold text-slate-800 mr-1 select-none">Follow Us</span>
      {socials.map((s) => (
        <a
          key={s.key}
          href={s.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={s.label}
          className={`flex h-7 w-7 items-center justify-center rounded-full text-white ${s.colorClass} shadow-xs transition-all duration-200 hover:scale-110 shrink-0`}
        >
          {s.svg}
        </a>
      ))}
    </div>
  );
}
