# Global Pulse — Automated SEO-First News Platform

**Global Pulse** is a production-ready, Google News, E-E-A-T, and AdSense-compliant news publication built with **Next.js (App Router)**, **Tailwind CSS**, **Firebase Firestore & Authentication**, and a modular **3-Agent Python Automation Pipeline** with a **WordPress-style `/admin` Review Dashboard**.

---

## Key Features

1. **Google News & AdSense Compliant Public Site**:
   - Breaking News ticker, Featured Top Story, Category sections (`Trending`, `Politics`, `Tech`, `Business`, `Sports`, `World`, `Science`), and full-text Search (`/search`).
   - Article template (`/article/[slug]`) with headline, sub-headline, featured image (`alt`, `caption`, `credit`), clickable Author Byline (`/author/[slug]`), Published & Last Updated timestamps, primary source attribution links, and related articles.
   - Mandatory trust pages: `/about`, `/editorial-policy`, `/contact`, `/privacy-policy`, `/terms`.
   - Non-intrusive, clearly labeled AdSense-ready ad slots.
2. **WordPress-Style Admin Dashboard (`/admin`)**:
   - Protected via Firebase Authentication (with a local demo mode fallback when env vars are unset).
   - **Drafts Review Queue** (Human-in-the-Loop): AI-generated stories are saved strictly as `status: "draft"` and require human review before going live.
   - **Rich Post Editor**: Markdown toolbar + live preview, editable permalink slug, category/tags/author selection, featured image & source attribution editors, and a **Built-in SEO Box** with live Google Search snippet preview.
   - **Feeds & Automation Settings (`/admin/settings`)**: Manage RSS/Google News feeds and topic/safety keywords.
3. **Built-in Technical SEO**:
   - Valid `NewsArticle` JSON-LD Schema markup on every article page.
   - Dynamic Open Graph & Twitter Card metadata.
   - Dynamic `/sitemap.xml`, 48-hour Google News `/news-sitemap.xml`, and `/robots.txt`.
4. **Automated News & SEO Agents (`/agents`)**:
   - `agent1_fetcher.py`: Fetches RSS/Google News feeds and deduplicates via SHA-256 `sourceHash`.
   - `agent2_rewriter.py`: Rewrites stories into original, neutral journalistic drafts (`status: "draft"`).
   - `agent3_seo.py`: Generates Meta Title, Meta Description, URL Slug, Tags, and 2–3 internal links to existing published articles.

---

## 1. Local Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Visit `http://localhost:3000` for the public site and `http://localhost:3000/admin` for the Newsroom CMS.
In local demo mode (before adding Firebase keys), sign in with passcode `globalpulse-demo`.

---

## 2. Adding Firebase Keys & Deploying Security Rules

1. Create a Firebase project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Cloud Firestore** and **Firebase Authentication** (Email/Password provider).
3. Copy your Web App config into `NEXT_PUBLIC_FIREBASE_*` in `.env.local`.
4. Generate a Service Account private key (`Project Settings > Service Accounts`) and set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in `.env.local`.
5. Deploy Firestore security rules and composite indexes:

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,firestore:indexes
```

---

## 3. Deploying to Firebase Hosting or Cloudflare Pages

### Option A: Firebase App Hosting / Frameworks Hosting
```bash
npx firebase-tools experiments:enable webframeworks
npx firebase-tools deploy --only hosting
```

### Option B: Cloudflare Pages
1. Connect your GitHub repository in **Cloudflare Dashboard > Workers & Pages**.
2. Set build command to `npx @cloudflare/next-on-pages` (or `npm run build` with Node.js compatibility).
3. Add all environment variables from `.env.example` in **Settings > Environment Variables**.

---

## 4. Activating the Hourly GitHub Actions Scheduler

1. Push this repository to GitHub.
2. Go to **Repository Settings > Secrets and variables > Actions** and add:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY`
   - `GEMINI_API_KEY` (or `OPENAI_API_KEY`)
3. Enable workflows in the **Actions** tab. `.github/workflows/hourly-news-pipeline.yml` will run every hour on the free tier (`0 * * * *`) and can also be triggered manually via **Run workflow**.

To test the agents locally in dry-run mode:
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r agents/requirements.txt
python agents/run_pipeline.py --dry-run
```
