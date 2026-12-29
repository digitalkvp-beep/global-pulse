import type { Metadata } from "next";
import { TrustPageShell } from "@/components/TrustPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Global Pulse Privacy Policy covering analytics, cookies, Google AdSense, and reader data protection.",
};

export default async function PrivacyPolicyPage() {
  return (
    <TrustPageShell eyebrow="Legal & Compliance" title="Privacy Policy">
      <p>
        <strong>Effective Date:</strong> January 1, 2026
      </p>
      <p>
        Global Pulse (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;)
        respects your privacy. This policy explains what limited information is
        collected when you visit our website and how it is used.
      </p>
      <h2>1. Information We Collect</h2>
      <p>
        We do not require registration to read articles on Global Pulse. We
        collect standard, aggregated server logs (browser type, referring URL,
        and page performance metrics) to maintain site security and Core Web
        Vitals.
      </p>
      <h2>2. Cookies &amp; Advertising Partners</h2>
      <p>
        Third-party vendors, including Google, may use cookies to serve ads
        based on a user&apos;s prior visits to this website or other websites.
        You may opt out of personalized advertising by visiting Google&apos;s{" "}
        <a
          href="https://adssettings.google.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          Ads Settings
        </a>
        .
      </p>
      <h2>3. Contact</h2>
      <p>
        For privacy inquiries, email{" "}
        <a href="mailto:privacy@globalpulsedaily.co.in">privacy@globalpulsedaily.co.in</a>.
      </p>
    </TrustPageShell>
  );
}
