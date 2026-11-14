import { LegalPage, legalPageMetadata } from "@/components/pages/legal-page";

export function generateMetadata() {
  return legalPageMetadata("privacy-policy");
}

export default function PrivacyPolicyPage() {
  return <LegalPage slug="privacy-policy" />;
}
