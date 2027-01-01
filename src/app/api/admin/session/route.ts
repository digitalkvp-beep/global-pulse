import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  getAdminSession,
  signSessionToken,
  verifyFirebaseIdToken,
} from "@/lib/admin-auth";
import { isFirebaseRestConfigured } from "@/lib/firebase/rest";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, session });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      idToken?: string;
      email?: string;
      passcode?: string;
    };

    let sessionPayload = null;

    if (body.idToken && isFirebaseRestConfigured()) {
      const verified = await verifyFirebaseIdToken(body.idToken);
      if (!verified) {
        return NextResponse.json(
          { error: "Invalid or unauthorized Firebase credentials." },
          { status: 401 }
        );
      }
      sessionPayload = {
        uid: verified.uid,
        email: verified.email,
        mode: "firebase" as const,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };
    } else if (body.passcode !== undefined) {
      const expectedPass = process.env.ADMIN_DEMO_PASSCODE || "globalpulse-demo";
      if (body.passcode !== expectedPass) {
        return NextResponse.json(
          { error: "Invalid newsroom passcode." },
          { status: 401 }
        );
      }
      // Shared passcode does not verify individual identity; ignore self-declared body.email.
      sessionPayload = {
        uid: "shared-admin-passcode",
        email: "shared-admin (passcode-authenticated)",
        mode: "demo" as const,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };
    } else {
      return NextResponse.json(
        { error: "Newsroom passcode is required." },
        { status: 400 }
      );
    }

    const isHttps =
      req.url.startsWith("https://") ||
      req.headers.get("x-forwarded-proto") === "https";

    const token = signSessionToken(sessionPayload);
    const res = NextResponse.json({ authenticated: true, session: sessionPayload });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
      secure: isHttps,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}
