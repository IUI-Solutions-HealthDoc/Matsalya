import { LegalPage, legalPageMetadata } from "@/components/pages/legal-page";

export function generateMetadata() {
  return legalPageMetadata(
    "terms",
    "Terms of Use",
    "The terms for using the Matsalya IVF Hospital website."
  );
}

export default function TermsPage() {
  return <LegalPage slug="terms" />;
}
