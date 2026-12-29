import type { Metadata } from "next";
import Link from "next/link";
import { TrustPageShell } from "@/components/TrustPageShell";
import { getAuthors } from "@/lib/repository";

export const metadata: Metadata = {
  title: "About Global Pulse",
  description:
    "Learn about Global Pulse's mission, newsroom leadership, and commitment to independent, verified journalism.",
};

export default async function AboutPage() {
  const authors = await getAuthors();

  return (
    <TrustPageShell eyebrow="Newsroom & Mission" title="About Global Pulse">
      <p>
        <strong>Global Pulse</strong> is an independent digital news publication
        dedicated to delivering timely, fact-checked reporting across world
        affairs, technology, macroeconomics, public policy, science, and sports.
      </p>
      <h2>Our Editorial Mission</h2>
      <p>
        We believe readers deserve clear, neutral, and well-sourced journalism
        free from sensationalism. Every story published on Global Pulse undergoes
        human editorial review, primary-source verification, and strict
        separation between news reporting and opinion.
      </p>
      <h2>Our Editorial Team</h2>
      <p>
        Meet the correspondents and editors who oversee our daily coverage:
      </p>
      <ul>
        {authors.map((author) => (
          <li key={author.id}>
            <Link href={`/author/${author.slug}`}>
              <strong>{author.name}</strong>
            </Link>{" "}
            — {author.role} ({author.credentials})
          </li>
        ))}
      </ul>
    </TrustPageShell>
  );
}
