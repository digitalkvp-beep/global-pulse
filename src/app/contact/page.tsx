import type { Metadata } from "next";
import { TrustPageShell } from "@/components/TrustPageShell";

export const metadata: Metadata = {
  title: "Contact & Corrections",
  description:
    "Contact the Global Pulse newsroom, submit news tips, or request a factual correction.",
};

export default async function ContactPage() {
  return (
    <TrustPageShell eyebrow="Newsroom Desk" title="Contact & Corrections">
      <p>
        We welcome reader feedback, news tips, press inquiries, and requests
        for factual corrections.
      </p>
      <h2>Editorial &amp; Corrections Desk</h2>
      <ul>
        <li>
          <strong>General Newsroom:</strong>{" "}
          <a href="mailto:desk@globalpulsedaily.co.in">desk@globalpulsedaily.co.in</a>
        </li>
        <li>
          <strong>Corrections &amp; Fact-Checks:</strong>{" "}
          <a href="mailto:corrections@globalpulsedaily.co.in">
            corrections@globalpulsedaily.co.in
          </a>
        </li>
        <li>
          <strong>Press &amp; Syndication:</strong>{" "}
          <a href="mailto:press@globalpulsedaily.co.in">press@globalpulsedaily.co.in</a>
        </li>
      </ul>
      <h2>Newsroom Mailing Address</h2>
      <p>
        Global Pulse Media Group
        <br />
        450 Lexington Avenue, Suite 1800
        <br />
        New York, NY 10017
      </p>
    </TrustPageShell>
  );
}
