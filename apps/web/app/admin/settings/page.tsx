"use client";

import React, { useState } from "react";
import { Save, Loader2, Building2, CheckCircle2 } from "lucide-react";
import { Tabs } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useSiteSettings } from "@/components/settings/use-site-settings";
import { GeneralSettingsCard } from "@/components/settings/general-settings-card";
import { LegalComplianceCard } from "@/components/settings/legal-compliance-card";
import { BrandingSettingsCard } from "@/components/settings/branding-settings-card";
import { SeoSocialCard } from "@/components/settings/seo-social-card";
import { SecuritySettingsCard } from "@/components/settings/security-settings-card";

type SettingsTab = "general" | "compliance" | "branding" | "seo" | "security";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "General & Contact" },
  { id: "compliance", label: "Legal & Compliance" },
  { id: "branding", label: "Branding Assets" },
  { id: "seo", label: "SEO & Social" },
  { id: "security", label: "Security & Account" },
];

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const settings = useSiteSettings();

  if (settings.loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Building2 className="w-5 h-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Hospital Site Settings
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Configure clinic contact details, statutory ART Act compliance credentials, branding, and SEO.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {settings.isDirty ? (
            <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50">
              Unsaved Changes
            </Badge>
          ) : (
            <Badge variant="outline" className="text-emerald-700 border-emerald-300 bg-emerald-50 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Up to Date
            </Badge>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="overflow-x-auto pb-1">
        <Tabs
          tabs={TABS}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId)}
          className="w-full sm:w-auto"
        />
      </div>

      {/* Tab Panes */}
      <div className="space-y-6">
        {activeTab === "general" && (
          <GeneralSettingsCard
            hospitalName={settings.hospitalName}
            setHospitalName={settings.setHospitalName}
            phone={settings.phone}
            setPhone={settings.setPhone}
            email={settings.email}
            setEmail={settings.setEmail}
            emergencyPhone={settings.emergencyPhone}
            setEmergencyPhone={settings.setEmergencyPhone}
            address={settings.address}
            setAddress={settings.setAddress}
            mapEmbedUrl={settings.mapEmbedUrl}
            setMapEmbedUrl={settings.setMapEmbedUrl}
            opdTimings={settings.opdTimings}
            setOpdTimings={settings.setOpdTimings}
          />
        )}

        {activeTab === "compliance" && (
          <LegalComplianceCard
            artRegistrationNo={settings.artRegistrationNo}
            setArtRegistrationNo={settings.setArtRegistrationNo}
            accreditations={settings.accreditations}
            setAccreditations={settings.setAccreditations}
          />
        )}

        {activeTab === "branding" && (
          <BrandingSettingsCard
            logoMedia={settings.logoMedia}
            setLogoMedia={settings.setLogoMedia}
            faviconMedia={settings.faviconMedia}
            setFaviconMedia={settings.setFaviconMedia}
          />
        )}

        {activeTab === "seo" && (
          <SeoSocialCard
            seoDefaults={settings.seoDefaults}
            setSeoDefaults={settings.setSeoDefaults}
            socialLinks={settings.socialLinks}
            setSocialLinks={settings.setSocialLinks}
          />
        )}

        {activeTab === "security" && <SecuritySettingsCard />}
      </div>

      {/* Sticky Save Action Bar (bounded to form width only; omitted on security tab which has its own update button) */}
      {activeTab !== "security" && (
        <div className="sticky bottom-4 z-20 rounded-xl border border-border bg-card/95 backdrop-blur-md px-4 sm:px-6 py-3 shadow-md mt-6">
          <div className="flex items-center justify-between gap-4">
            <div className="text-xs text-muted-foreground hidden sm:block">
              {settings.isDirty ? "Remember to save your configuration changes." : "All changes saved."}
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <Button
                type="button"
                variant="primary"
                onClick={settings.handleSave}
                disabled={settings.saving}
                className="gap-2 w-full sm:w-auto font-medium"
              >
                {settings.saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Settings...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Changes</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
