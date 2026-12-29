import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { incrementArticleViews } from "@/lib/repository";
import {
  classifyDevice,
  classifyReferrer,
  recordViewEvent,
} from "@/lib/analytics";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { slug?: string; referrer?: string };
    const slug = body.slug?.trim();
    if (!slug) {
      return NextResponse.json({ error: "Missing slug" }, { status: 400 });
    }

    let cfCountry = req.headers.get("cf-ipcountry") || "";
    let cfCity = req.headers.get("cf-ipcity") || "";
    try {
      const ctx = await getCloudflareContext({ async: true });
      const cf = (ctx as { cf?: { country?: string; city?: string } } | undefined)?.cf;
      if (!cfCountry && cf?.country) cfCountry = cf.country;
      if (!cfCity && cf?.city) cfCity = cf.city;
    } catch {
      // Ignore outside Cloudflare Workers
    }

    const country = cfCountry || "IN";
    const city = cfCity || "Unknown";
    const userAgent = req.headers.get("user-agent") || "";
    const rawReferrer = body.referrer || req.headers.get("referer") || "";

    await Promise.all([
      incrementArticleViews(slug),
      recordViewEvent({
        slug,
        country,
        city,
        device: classifyDevice(userAgent),
        referrer: classifyReferrer(rawReferrer),
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
