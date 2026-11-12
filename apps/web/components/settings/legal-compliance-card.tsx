"use client";

import React from "react";
import { ShieldCheck, Plus, Trash2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Accreditation } from "./types";

interface LegalComplianceCardProps {
  artRegistrationNo: string;
  setArtRegistrationNo: (val: string) => void;
  accreditations: Accreditation[];
  setAccreditations: (val: Accreditation[]) => void;
}

export function LegalComplianceCard({
  artRegistrationNo,
  setArtRegistrationNo,
  accreditations,
  setAccreditations,
}: LegalComplianceCardProps) {
  const handleAddAccreditation = () => {
    setAccreditations([...accreditations, { name: "", number: "" }]);
  };

  const handleUpdateAccreditation = (index: number, key: keyof Accreditation, val: string) => {
    const updated = [...accreditations];
    updated[index] = { ...updated[index], [key]: val };
    setAccreditations(updated);
  };

  const handleRemoveAccreditation = (index: number) => {
    setAccreditations(accreditations.filter((_, i) => i !== index));
  };

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>Legal & Statutory Compliance</span>
        </CardTitle>
        <CardDescription>
          Regulatory credentials required to be displayed across the website under national healthcare legislation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* ART Act Notice Box */}
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <label className="text-sm font-semibold text-foreground">
                National ART Act 2021 Registration Number *
              </label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Statutory registration with the National Assisted Reproductive Technology & Surrogacy Registry.
              </p>
            </div>
            <Input
              value={artRegistrationNo}
              onChange={(e) => setArtRegistrationNo(e.target.value)}
              placeholder="e.g. UP/ART/2023/00481"
              className="w-full sm:w-64 font-mono font-medium text-emerald-700 bg-background shrink-0"
            />
          </div>
        </div>

        {/* Accreditations Section */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h4 className="text-sm font-semibold text-foreground">Accreditations & Certifications</h4>
              <p className="text-xs text-muted-foreground">
                Displayed in the website footer and trust badges (e.g. ISAR, NABH, ISO).
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddAccreditation}
              className="gap-1 text-xs shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Accreditation</span>
            </Button>
          </div>

          <div className="space-y-2.5">
            {accreditations.length === 0 ? (
              <p className="text-xs text-muted-foreground italic py-2">
                No extra accreditations configured. Click &quot;Add Accreditation&quot; above.
              </p>
            ) : (
              accreditations.map((acc, index) => (
                <div key={index} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 sm:p-0 rounded-lg bg-muted/20 sm:bg-transparent border sm:border-0 border-border/40">
                  <Input
                    placeholder="Accreditation Authority (e.g. ISAR)"
                    value={acc.name}
                    onChange={(e) => handleUpdateAccreditation(index, "name", e.target.value)}
                    className="flex-1 text-xs min-w-0"
                  />
                  <Input
                    placeholder="Certificate / License #"
                    value={acc.number}
                    onChange={(e) => handleUpdateAccreditation(index, "number", e.target.value)}
                    className="flex-1 font-mono text-xs min-w-0"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveAccreditation(index)}
                    className="text-destructive hover:bg-destructive/10 px-2.5 self-end sm:self-auto shrink-0"
                    aria-label="Remove accreditation"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="sm:hidden text-xs ml-1">Remove</span>
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
