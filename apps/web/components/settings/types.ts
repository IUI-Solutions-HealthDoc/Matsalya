import { MediaItem } from "@/components/media/media-types";

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  twitter?: string;
  [key: string]: string | undefined;
}

export interface Accreditation {
  name: string;
  number: string;
}

export interface SeoDefaults {
  meta_title?: string;
  meta_description?: string;
}

export interface SiteSettingsData {
  id: string;
  hospital_name: string;
  phone: string;
  email: string;
  emergency_phone: string | null;
  address: string;
  map_embed_url: string | null;
  opd_timings: string;
  art_registration_no: string;
  logo_media_id: string | null;
  favicon_media_id: string | null;
  logo_media: MediaItem | null;
  favicon_media: MediaItem | null;
  social_links: SocialLinks | null;
  accreditations: Accreditation[] | null;
  seo_defaults: SeoDefaults | null;
  created_at: string;
  updated_at: string;
}

