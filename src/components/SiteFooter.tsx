import Link from "next/link";
import { CATEGORIES } from "@/types/news";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-stone-950 text-stone-300 mt-16 border-t border-stone-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <Link href="/" className="font-serif text-2xl font-bold text-white">
            Global <span className="text-red-500">Pulse</span>
          </Link>
          <p className="text-sm text-stone-400 mt-3 leading-relaxed">
            An independent digital newsroom committed to factual reporting,
            transparent sourcing, and strict editorial accountability.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-100 mb-3">
            Sections
          </h3>
          <ul className="space-y-2 text-sm">
            {CATEGORIES.map((cat) => (
              <li key={cat.slug}>
                <Link
                  href={`/category/${cat.slug}`}
                  className="text-stone-400 hover:text-white transition-colors"
                >
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-100 mb-3">
            Trust &amp; Governance
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link
                href="/about"
                className="text-stone-400 hover:text-white transition-colors"
              >
                About Global Pulse
              </Link>
            </li>
            <li>
              <Link
                href="/editorial-policy"
                className="text-stone-400 hover:text-white transition-colors"
              >
                Editorial &amp; Fact-Check Policy
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="text-stone-400 hover:text-white transition-colors"
              >
                Contact &amp; Corrections
              </Link>
            </li>
            <li>
              <Link
                href="/privacy-policy"
                className="text-stone-400 hover:text-white transition-colors"
              >
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link
                href="/terms"
                className="text-stone-400 hover:text-white transition-colors"
              >
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-100 mb-3">
            Syndication &amp; Sitemaps
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link
                href="/sitemap.xml"
                className="text-stone-400 hover:text-white transition-colors"
              >
                XML Sitemap
              </Link>
            </li>
            <li>
              <Link
                href="/news-sitemap.xml"
                className="text-stone-400 hover:text-white transition-colors"
              >
                Google News Sitemap (48h)
              </Link>
            </li>
            <li>
              <Link
                href="/rss.xml"
                className="text-stone-400 hover:text-white transition-colors"
              >
                RSS 2.0 Feed
              </Link>
            </li>
            <li>
              <Link
                href="/robots.txt"
                className="text-stone-400 hover:text-white transition-colors"
              >
                Robots.txt
              </Link>
            </li>
            <li>
              <Link
                href="/admin"
                className="text-stone-400 hover:text-white transition-colors"
              >
                Editorial Dashboard
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <span>© {year} Global Pulse Media. All rights reserved.</span>
          <span>
            Built for Google News, E-E-A-T &amp; AdSense compliance.
          </span>
        </div>
      </div>
    </footer>
  );
}
