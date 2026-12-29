import type { Metadata } from "next";
import { TrustPageShell } from "@/components/TrustPageShell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms of Service governing access to and use of Global Pulse.",
};

export default async function TermsPage() {
  return (
    <TrustPageShell eyebrow="Legal & Compliance" title="Terms of Service">
      <p>
        By accessing or using Global Pulse, you agree to be bound by these Terms
        of Service and all applicable laws.
      </p>
      <h2>1. Intellectual Property</h2>
      <p>
        All original reporting, headlines, graphics, and editorial compilations
        published on Global Pulse are protected by copyright. Brief excerpts
        with clear attribution and a link back to the original article are
        permitted under fair use.
      </p>
      <h2>2. Informational Purpose</h2>
      <p>
        Content published on Global Pulse is for general informational purposes
        only and does not constitute financial, legal, or medical advice.
      </p>
      <h2>3. Changes to Terms</h2>
      <p>
        We may update these Terms periodically. Continued use of the site after
        updates constitutes acceptance of the revised Terms.
      </p>
    </TrustPageShell>
  );
}
