import type { SiteSettingsData } from "@/components/settings/types";

/**
 * Fallback site-wide constants if the backend API is unreachable.
 */
export const SITE = {
  name: "Matsalya IVF Hospital",
  tagline: "Affordable + Premium IVF Hospital",
  address: "24 Rosewood Avenue, Sector 18, Noida, Uttar Pradesh 201301",
  opdTimings: "Monday to Saturday: 9:00 AM – 6:00 PM (IST)",
  email: "care@matsalyaivf.com",
  phoneDisplay: "+91 98765 43210",
  phoneHref: "tel:+919876543210",
  artRegistrationNo: "UP/ART/2023/00481",
  links: {
    whatsapp: "https://wa.me/919876543210",
  },
} as const;

export type SiteConfig = typeof SITE;

/**
 * The site settings (header, footer, contact details), cached like all public data. Saving them
 * in /admin/settings refreshes the "settings" tag, so changes show at once without every visit
 * calling the API (ARCHITECTURE §13).
 */
export async function getSiteSettings(): Promise<SiteSettingsData> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
  try {
    const res = await fetch(`${apiUrl}/api/v1/settings`, {
      cache: "force-cache",
      next: { revalidate: 3600, tags: ["settings"] },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.data) {
        return json.data;
      }
    }
  } catch (error) {
    console.error(
      "Failed to fetch dynamic site settings, falling back to static config:",
      error
    );
  }

  // Fallback defaults if API is offline or during static build
  return {
    id: "00000000-0000-0000-0000-000000000001",
    hospital_name: SITE.name,
    phone: SITE.phoneDisplay,
    email: SITE.email,
    emergency_phone: null,
    address: SITE.address,
    map_embed_url: null,
    opd_timings: SITE.opdTimings,
    art_registration_no: SITE.artRegistrationNo,
    logo_media_id: null,
    favicon_media_id: null,
    logo_media: null,
    favicon_media: null,
    social_links: null,
    accreditations: null,
    seo_defaults: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export function formatPhoneHref(phone?: string | null): string {
  if (!phone) return SITE.phoneHref;
  const digits = phone.replace(/[^\d+]/g, "");
  return `tel:${digits}`;
}
