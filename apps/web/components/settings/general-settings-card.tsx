"use client";

import React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface GeneralSettingsCardProps {
  hospitalName: string;
  setHospitalName: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  email: string;
  setEmail: (val: string) => void;
  emergencyPhone: string;
  setEmergencyPhone: (val: string) => void;
  address: string;
  setAddress: (val: string) => void;
  mapEmbedUrl: string;
  setMapEmbedUrl: (val: string) => void;
  opdTimings: string;
  setOpdTimings: (val: string) => void;
}

export function GeneralSettingsCard({
  hospitalName,
  setHospitalName,
  phone,
  setPhone,
  email,
  setEmail,
  emergencyPhone,
  setEmergencyPhone,
  address,
  setAddress,
  mapEmbedUrl,
  setMapEmbedUrl,
  opdTimings,
  setOpdTimings,
}: GeneralSettingsCardProps) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">General Information & Contact</CardTitle>
        <CardDescription>
          Hospital identity, primary visitor contact points, address, and clinic OPD hours.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-foreground">Hospital Name *</label>
            <Input
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              placeholder="e.g. Matsalya IVF Hospital"
              className="mt-1"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Primary Phone *</label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +91 98765 43210"
              className="mt-1"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Contact Email *</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. care@matsalyaivf.com"
              className="mt-1"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">24/7 Emergency Line</label>
            <Input
              value={emergencyPhone}
              onChange={(e) => setEmergencyPhone(e.target.value)}
              placeholder="e.g. +91 98765 43211 (Embryology emergency)"
              className="mt-1"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-foreground">Hospital Address *</label>
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            rows={2}
            placeholder="Full physical postal address for navigation and footfall"
            className="w-full mt-1 px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-foreground">OPD Timings *</label>
            <textarea
              value={opdTimings}
              onChange={(e) => setOpdTimings(e.target.value)}
              rows={3}
              placeholder="e.g. Mon–Sat: 9:00 AM – 6:00 PM (IST)"
              className="w-full mt-1 px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Google Map Embed URL</label>
            <textarea
              value={mapEmbedUrl}
              onChange={(e) => setMapEmbedUrl(e.target.value)}
              rows={3}
              placeholder="https://www.google.com/maps/embed?pb=..."
              className="w-full mt-1 px-3 py-2 text-sm rounded-md border border-input bg-background text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-mono text-xs"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

