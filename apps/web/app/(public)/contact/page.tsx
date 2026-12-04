import React from "react";
import { ClinicMap } from "@/components/contact/clinic-map";
import { EnquiryForm } from "@/components/enquiry-form";
import { MapPin, Clock, Phone, Mail, Compass } from "lucide-react";
import { getSiteSettings, formatPhoneHref } from "@/lib/site";

export const metadata = {
  title: "Book Your Consultation & Contact",
  description:
    "Request an in-person or virtual fertility consultation with our clinical coordination team at Matsalya IVF Hospital in Noida.",
};

export default async function ContactPage() {
  const settings = await getSiteSettings();

  return (
    <div className="pt-24 pb-16 md:pt-32 md:pb-24 bg-gradient-to-b from-blush/60 via-white to-sky/30">
      <div className="container mx-auto max-w-[1120px] px-6">
        <div className="max-w-2xl mx-auto text-center mb-12">
          <span className="eyebrow block mb-2">Hospital Appointment</span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-ink tracking-tight mb-4">
            Book Your Consultation
          </h1>
          <p className="text-mutedInk text-base leading-relaxed">
            Leave your details below and our hospital clinical coordination team will phone you to discuss suitable consultation timings and answer your questions.
          </p>
        </div>

        <div className="mx-auto max-w-[960px] rounded-3xl bg-white border border-line shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Hospital Contact Details */}
          <div className="lg:col-span-5 bg-gradient-to-br from-blush-2 via-sky-2 to-blush p-8 sm:p-10 flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-ink mb-1">{settings.hospital_name}</h2>
                <p className="text-xs text-mutedInk">Advanced Reproductive Medicine &amp; Embryology</p>
              </div>

              <div className="space-y-5 text-sm text-ink/90">
                <div className="flex items-start gap-3.5">
                  <div className="h-8 w-8 rounded-full bg-white/70 flex items-center justify-center shrink-0 shadow-xs border border-line/40">
                    <MapPin className="h-4 w-4 text-rose" />
                  </div>
                  <div>
                    <span className="font-semibold block">Address</span>
                    <span className="text-xs text-mutedInk leading-relaxed">
                      {settings.address}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="h-8 w-8 rounded-full bg-white/70 flex items-center justify-center shrink-0 shadow-xs border border-line/40">
                    <Clock className="h-4 w-4 text-rose" />
                  </div>
                  <div>
                    <span className="font-semibold block">OPD Hours</span>
                    <span className="text-xs text-mutedInk whitespace-pre-line">
                      {settings.opd_timings}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="h-8 w-8 rounded-full bg-white/70 flex items-center justify-center shrink-0 shadow-xs border border-line/40">
                    <Phone className="h-4 w-4 text-rose" />
                  </div>
                  <div>
                    <span className="font-semibold block">Direct Telephone</span>
                    <a href={formatPhoneHref(settings.phone)} className="text-xs text-rose font-bold hover:underline">
                      {settings.phone}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="h-8 w-8 rounded-full bg-white/70 flex items-center justify-center shrink-0 shadow-xs border border-line/40">
                    <Mail className="h-4 w-4 text-rose" />
                  </div>
                  <div>
                    <span className="font-semibold block">Clinical Email</span>
                    <a href={`mailto:${settings.email}`} className="text-xs text-rose font-bold hover:underline">
                      {settings.email}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="h-8 w-8 rounded-full bg-white/70 flex items-center justify-center shrink-0 shadow-xs border border-line/40">
                    <Compass className="h-4 w-4 text-rose" />
                  </div>
                  <div>
                    <span className="font-semibold block">Location &amp; Access</span>
                    <span className="text-xs text-mutedInk leading-relaxed">
                      5 minutes from Noida Sector 18 Metro Station. Dedicated patient parking available on-site.
                    </span>
                  </div>
                </div>
              </div>

              <ClinicMap src={settings.map_embed_url} hospitalName={settings.hospital_name} />
            </div>

            <div className="mt-8 pt-6 border-t border-line/60">
              <span className="block text-xs font-mono text-mutedInk font-semibold">
                ART Registration: {settings.art_registration_no}
              </span>
            </div>
          </div>

          {/* Right Column: Appointment Form */}
          <div className="lg:col-span-7 p-8 sm:p-10">
            <EnquiryForm source="contact" />
          </div>
        </div>
      </div>
    </div>
  );
}
