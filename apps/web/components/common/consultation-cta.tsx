import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeader } from "@/components/ui/section";

interface ConsultationCtaProps {
  title?: string;
  description?: string;
}

/** Closing "Book Your Consultation" band. Wording says it's a request: the team calls back. */
export function ConsultationCta({
  title = "Not sure where to start?",
  description = "Send us a request and our team will call you back to talk through your options.",
}: ConsultationCtaProps) {
  return (
    // A soft blue-to-pink fade over the light-blue band
    <Section tone="sky" className="bg-gradient-to-br from-sky to-blush">
      <SectionHeader align="center" title={title} description={description} />
      <div className="flex justify-center">
        <Link href="/contact" className={buttonVariants()}>
          Book Your Consultation
        </Link>
      </div>
    </Section>
  );
}
