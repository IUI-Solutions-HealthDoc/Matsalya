import { LegalPage, legalPageMetadata } from "@/components/pages/legal-page";

export function generateMetadata() {
  return legalPageMetadata("terms");
}

export default function TermsPage() {
  return <LegalPage slug="terms" />;
}
