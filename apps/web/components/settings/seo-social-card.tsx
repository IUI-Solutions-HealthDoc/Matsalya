"use client";

import React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { SeoDefaults, SocialLinks } from "./types";

interface SeoSocialCardProps {
  seoDefaults: SeoDefaults;
  setSeoDefaults: (val: SeoDefaults) => void;
  socialLinks: SocialLinks;
  setSocialLinks: (val: SocialLinks) => void;
}

export function SeoSocialCard({
  seoDefaults,
  setSeoDefaults,
  socialLinks,
  setSocialLinks,
}: SeoSocialCardProps) {
  const updateSocial = (key: keyof SocialLinks, val: string) => {
    setSocialLinks({ ...socialLinks, [key]: val });
  };

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">SEO Defaults & Social Media</CardTitle>
        <CardDescription>
          Search engine metadata fallbacks and official social media channel profile URLs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* SEO Defaults */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">Global SEO Fallbacks</h4>
          <div>
            <label className="text-xs font-semibold text-foreground">Default Meta Title</label>
            <Input
              value={seoDefaults.meta_title || ""}
              onChange={(e) => setSeoDefaults({ ...seoDefaults, meta_title: e.target.value })}
              placeholder="e.g. Matsalya IVF Hospital | World-Class Fertility Care"
              className="mt-1"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Default Meta Description</label>
            <textarea
              value={seoDefaults.meta_description || ""}
              onChange={(e) =>
                setSeoDefaults({ ...seoDefaults, meta_description: e.target.value })
              }
              rows={2}
              placeholder="Default description displayed when an individual page lacks custom meta tags"
              className="w-full mt-1 px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
        </div>

        <hr className="border-border" />

        {/* Social Links */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">Social Channels</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Facebook URL</label>
              <Input
                value={socialLinks.facebook || ""}
                onChange={(e) => updateSocial("facebook", e.target.value)}
                placeholder="https://facebook.com/matsalyaivf"
                className="mt-1 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Instagram URL</label>
              <Input
                value={socialLinks.instagram || ""}
                onChange={(e) => updateSocial("instagram", e.target.value)}
                placeholder="https://instagram.com/matsalyaivf"
                className="mt-1 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">YouTube Channel URL</label>
              <Input
                value={socialLinks.youtube || ""}
                onChange={(e) => updateSocial("youtube", e.target.value)}
                placeholder="https://youtube.com/@matsalyaivf"
                className="mt-1 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">LinkedIn Company URL</label>
              <Input
                value={socialLinks.linkedin || ""}
                onChange={(e) => updateSocial("linkedin", e.target.value)}
                placeholder="https://linkedin.com/company/matsalyaivf"
                className="mt-1 text-xs"
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

