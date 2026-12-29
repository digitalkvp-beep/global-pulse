import { NextResponse } from "next/server";
import { incrementArticleViews } from "@/lib/repository";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { slug?: string };
    const slug = body.slug?.trim();
    if (!slug) {
      return NextResponse.json({ error: "Missing slug" }, { status: 400 });
    }
    await incrementArticleViews(slug);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
