"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/ui/toast";
import { authFetch } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import type { MediaItem } from "@/components/media/media-types";
import type {
  SiteSettingsData,
  SocialLinks,
  Accreditation,
  SeoDefaults,
} from "./types";

export function useSiteSettings() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // Form Fields
  const [hospitalName, setHospitalName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [address, setAddress] = useState("");
  const [mapEmbedUrl, setMapEmbedUrl] = useState("");
  const [opdTimings, setOpdTimings] = useState("");
  const [artRegistrationNo, setArtRegistrationNo] = useState("");

  // Media
  const [logoMedia, setLogoMedia] = useState<MediaItem | null>(null);
  const [faviconMedia, setFaviconMedia] = useState<MediaItem | null>(null);

  // JSON fields
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({
    facebook: "",
    instagram: "",
    youtube: "",
    linkedin: "",
    twitter: "",
  });
  const [accreditations, setAccreditations] = useState<Accreditation[]>([]);
  const [seoDefaults, setSeoDefaults] = useState<SeoDefaults>({
    meta_title: "",
    meta_description: "",
  });

  const populateFromData = useCallback((data: SiteSettingsData) => {
    setHospitalName(data.hospital_name || "");
    setPhone(data.phone || "");
    setEmail(data.email || "");
    setEmergencyPhone(data.emergency_phone || "");
    setAddress(data.address || "");
    setMapEmbedUrl(data.map_embed_url || "");
    setOpdTimings(data.opd_timings || "");
    setArtRegistrationNo(data.art_registration_no || "");

    setLogoMedia(data.logo_media || null);
    setFaviconMedia(data.favicon_media || null);

    setSocialLinks({
      facebook: data.social_links?.facebook || "",
      instagram: data.social_links?.instagram || "",
      youtube: data.social_links?.youtube || "",
      linkedin: data.social_links?.linkedin || "",
      twitter: data.social_links?.twitter || "",
    });

    setAccreditations(data.accreditations || []);
    setSeoDefaults({
      meta_title: data.seo_defaults?.meta_title || "",
      meta_description: data.seo_defaults?.meta_description || "",
    });

    setIsDirty(false);
  }, []);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch("/api/v1/settings");
      if (!res.ok) {
        throw new Error(`Failed to load settings: ${res.statusText}`);
      }
      const json = await res.json();
      if (json.data) {
        populateFromData(json.data);
      }
    } catch (err: unknown) {
      toast({
        title: "Failed to load settings",
        description: err instanceof Error ? err.message : "Network error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [populateFromData, toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const markDirty = () => setIsDirty(true);

  const handleSave = async () => {
    if (!hospitalName.trim()) {
      toast({
        title: "Validation Error",
        description: "Hospital Name is required.",
        variant: "destructive",
      });
      return;
    }
    if (!phone.trim()) {
      toast({
        title: "Validation Error",
        description: "Primary Phone is required.",
        variant: "destructive",
      });
      return;
    }
    if (!email.trim()) {
      toast({
        title: "Validation Error",
        description: "Contact Email is required.",
        variant: "destructive",
      });
      return;
    }
    if (!artRegistrationNo.trim()) {
      toast({
        title: "Compliance Error",
        description: "National ART Act Registration Number is legally required.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        hospital_name: hospitalName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        emergency_phone: emergencyPhone.trim() || null,
        address: address.trim(),
        map_embed_url: mapEmbedUrl.trim() || null,
        opd_timings: opdTimings.trim(),
        art_registration_no: artRegistrationNo.trim(),
        logo_media_id: logoMedia?.id || null,
        favicon_media_id: faviconMedia?.id || null,
        social_links: socialLinks,
        accreditations,
        seo_defaults: seoDefaults,
      };

      const res = await authFetch("/api/v1/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(errorData, "Failed to save settings.", res));
      }

      const json = await res.json();
      if (json.data) {
        populateFromData(json.data);
      }

      toast({
        title: "Settings Saved",
        description: "Hospital configuration updated successfully.",
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Save Failed",
        description: err instanceof Error ? err.message : "Could not update settings",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return {
    loading,
    saving,
    isDirty,
    markDirty,
    // General
    hospitalName,
    setHospitalName: (val: string) => { setHospitalName(val); markDirty(); },
    phone,
    setPhone: (val: string) => { setPhone(val); markDirty(); },
    email,
    setEmail: (val: string) => { setEmail(val); markDirty(); },
    emergencyPhone,
    setEmergencyPhone: (val: string) => { setEmergencyPhone(val); markDirty(); },
    address,
    setAddress: (val: string) => { setAddress(val); markDirty(); },
    mapEmbedUrl,
    setMapEmbedUrl: (val: string) => { setMapEmbedUrl(val); markDirty(); },
    opdTimings,
    setOpdTimings: (val: string) => { setOpdTimings(val); markDirty(); },
    // Legal & Compliance
    artRegistrationNo,
    setArtRegistrationNo: (val: string) => { setArtRegistrationNo(val); markDirty(); },
    accreditations,
    setAccreditations: (val: Accreditation[]) => { setAccreditations(val); markDirty(); },
    // Media
    logoMedia,
    setLogoMedia: (media: MediaItem | null) => { setLogoMedia(media); markDirty(); },
    faviconMedia,
    setFaviconMedia: (media: MediaItem | null) => { setFaviconMedia(media); markDirty(); },
    // Social & SEO
    socialLinks,
    setSocialLinks: (val: SocialLinks) => { setSocialLinks(val); markDirty(); },
    seoDefaults,
    setSeoDefaults: (val: SeoDefaults) => { setSeoDefaults(val); markDirty(); },
    // Actions
    handleSave,
    fetchSettings,
  };
}

