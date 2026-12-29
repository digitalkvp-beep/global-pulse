import { NextResponse } from "next/server";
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

    const country = req.headers.get("cf-ipcountry") || "IN";
    const userAgent = req.headers.get("user-agent") || "";
    const rawReferrer = body.referrer || req.headers.get("referer") || "";

    await Promise.all([
      incrementArticleViews(slug),
      recordViewEvent({
        slug,
        country,
        device: classifyDevice(userAgent),
        referrer: classifyReferrer(rawReferrer),
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
