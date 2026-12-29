import fs from "node:fs";
import path from "node:path";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// Load .env.local if present
const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!projectId || !clientEmail || !privateKey) {
  console.error(
    "Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in environment or .env.local"
  );
  process.exit(1);
}

initializeApp({
  credential: cert({ projectId, clientEmail, privateKey }),
});

const db = getFirestore();
const storePath = path.join(process.cwd(), ".data", "store.json");

if (!fs.existsSync(storePath)) {
  console.error("No .data/store.json found. Start the app once (`npm run dev`) to generate seed data.");
  process.exit(1);
}

const store = JSON.parse(fs.readFileSync(storePath, "utf-8"));

async function seed() {
  console.log(`Seeding Firestore project: ${projectId}...`);

  for (const author of store.authors || []) {
    await db.collection("authors").doc(author.id).set(author, { merge: true });
  }
  console.log(`  ✓ Authors: ${(store.authors || []).length}`);

  for (const article of store.articles || []) {
    await db.collection("articles").doc(article.id).set(article, { merge: true });
  }
  console.log(`  ✓ Articles: ${(store.articles || []).length}`);

  for (const feed of store.feedSources || []) {
    await db.collection("feed_sources").doc(feed.id).set(feed, { merge: true });
  }
  console.log(`  ✓ Feed Sources: ${(store.feedSources || []).length}`);

  if (store.settings) {
    await db.collection("settings").doc("default").set(store.settings, { merge: true });
    console.log("  ✓ Automation Settings: default");
  }

  console.log("Firestore seed complete!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
