import type { Metadata } from "next";
import { TrustPageShell } from "@/components/TrustPageShell";

export const metadata: Metadata = {
  title: "Editorial & Fact-Checking Policy",
  description:
    "How Global Pulse verifies sources, uses AI-assisted drafting with mandatory human-in-the-loop review, and handles corrections.",
};

export default async function EditorialPolicyPage() {
  return (
    <TrustPageShell
      eyebrow="Standards & Ethics"
      title="Editorial & Fact-Checking Policy"
    >
      <p>
        Global Pulse adheres to rigorous journalistic standards designed to
        uphold accuracy, transparency, and reader trust in every article we
        publish.
      </p>
      <h2>1. Human-in-the-Loop Editorial Review</h2>
      <p>
        While our newsroom uses automated monitoring tools to surface trending
        dispatches from vetted wire and institutional feeds,{" "}
        <strong>no article is ever published automatically</strong>. Every
        draft must be reviewed, fact-checked, and approved by a human editor
        before going live.
      </p>
      <h2>2. Source Attribution &amp; Verification</h2>
      <p>
        All factual claims, statistics, and policy announcements are linked to
        primary institutional records, official filings, or named wire reports
        at the bottom of each article.
      </p>
      <h2>3. Corrections &amp; Updates</h2>
      <p>
        When an error is identified, we correct it promptly and update the
        article&apos;s visible <em>Last Updated</em> timestamp. Significant
        factual corrections are noted transparently at the top or bottom of the
        story.
      </p>
      <h2>4. Independence &amp; Advertising</h2>
      <p>
        Editorial decisions are made independently of advertisers and sponsors.
        Advertising slots are clearly labeled and separated from editorial
        content.
      </p>
    </TrustPageShell>
  );
}
