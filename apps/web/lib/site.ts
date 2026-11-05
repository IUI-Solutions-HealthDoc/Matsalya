/**
 * Global site-wide constants and hospital metadata.
 */
export const SITE = {
  name: "Matsalya",
  tagline: "Affordable + Premium IVF Hospital",
  address: "24 Rosewood Avenue, Sector 18, Noida 201301",
  opdTimings: "Monday to Saturday, 9:00 AM – 6:00 PM (IST)",
  email: "care@matsalya.com",
  phoneDisplay: "+91 98765 43210",
  phoneHref: "tel:+919876543210",
  artRegistrationNo: "ART-0000-2026",
  links: {
    whatsapp: "https://wa.me/919876543210",
  },
} as const;

export type SiteConfig = typeof SITE;

