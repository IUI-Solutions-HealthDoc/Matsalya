import { LegalPage, legalPageMetadata } from "@/components/pages/legal-page";

export function generateMetadata() {
  return legalPageMetadata(
    "privacy-policy",
    "Privacy Policy",
    "How Matsalya protects your personal data."
  );
}

export default function PrivacyPolicyPage() {
  return <LegalPage slug="privacy-policy" />;
}
