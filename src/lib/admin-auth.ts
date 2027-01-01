import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  isFirebaseRestConfigured,
  verifyFirebaseIdTokenRest,
} from "@/lib/firebase/rest";

export const ADMIN_COOKIE_NAME = "gp_admin_session";

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    "global-pulse-local-dev-secret-change-in-prod"
  );
}

export interface AdminSession {
  uid: string;
  email: string;
  mode: "firebase" | "demo";
  exp: number;
}

export function signSessionToken(payload: AdminSession): string {
  const data = Buffer.from(JSON.stringify(payload), "utf-8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): AdminSession | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");

  if (
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf-8")
    ) as AdminSession;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function getVerifiedEditorIdentity(session: AdminSession): string {
  return session.mode === "firebase"
    ? session.email
    : "shared-admin (passcode-authenticated)";
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  if (!isFirebaseRestConfigured()) return null;
  return verifyFirebaseIdTokenRest(idToken);
}
