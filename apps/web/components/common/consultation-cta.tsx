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
    <Section tone="sky">
      <SectionHeader align="center" title={title} description={description} />
      <div className="flex justify-center">
        <Link href="/contact" className={buttonVariants()}>
          Book Your Consultation
        </Link>
      </div>
    </Section>
  );
}
