import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getSeoGrowthReport,
  runSeoGrowthAgent,
} from "@/lib/seo-growth-agent";
import {
  getStoredSupervisorReport,
  runSupervisorAgent,
  saveWhatsAppConfig,
} from "@/lib/supervisor-agent";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [seoGrowth, supervisor] = await Promise.all([
    getSeoGrowthReport(),
    getStoredSupervisorReport(),
  ]);
  return NextResponse.json({ ok: true, seoGrowth, supervisor });
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    action?: "run_all" | "save_whatsapp" | "send_whatsapp_now";
    enabled?: boolean;
    phone?: string;
    callmebotApiKey?: string;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    body = { action: "run_all" };
  }

  if (body.action === "save_whatsapp") {
    const cfg = await saveWhatsAppConfig({
      enabled: Boolean(body.enabled),
      phone: body.phone ?? "",
      callmebotApiKey: body.callmebotApiKey ?? "",
    });
    const supervisor = await runSupervisorAgent({ forceWhatsApp: false });
    return NextResponse.json({ ok: true, whatsappConfig: cfg, supervisor });
  }

  if (body.action === "send_whatsapp_now") {
    const supervisor = await runSupervisorAgent({ forceWhatsApp: true });
    return NextResponse.json({ ok: true, supervisor });
  }

  const seoGrowth = await runSeoGrowthAgent(
    {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    },
    3
  );
  const supervisor = await runSupervisorAgent({ forceWhatsApp: false });
  return NextResponse.json({ ok: true, seoGrowth, supervisor });
}
