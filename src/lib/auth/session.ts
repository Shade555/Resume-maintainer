import crypto from "node:crypto";
import { cookies } from "next/headers";
import { decryptSecretAtRest, encryptSecretAtRest } from "@/lib/ai/provider";

export interface UserSession {
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  githubToken?: string;
  exp: number;
}

const COOKIE_NAME = "commitcv_session";
export const GOOGLE_DRIVE_COOKIE_NAME = "commitcv_google_drive";
const EPHEMERAL_FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString("hex");

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && !configured.includes("replace-with-")) return configured;
  return process.env.NODE_ENV === "production"
    ? EPHEMERAL_FALLBACK_SESSION_SECRET
    : "commitcv-local-session-secret-dev-only";
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac("sha256", getSessionSecret()).update(payloadB64).digest("base64url");
}

export function createSessionToken(session: Omit<UserSession, "exp">): string {
  const full: UserSession = {
    ...session,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): UserSession | null {
  if (!token) return null;
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return null;
  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as UserSession;
    if (decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<UserSession | null> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(COOKIE_NAME)?.value);
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;

export function createGoogleDriveCookieValue(accessToken: string, expiresInSec = 3500): string {
  const payload = JSON.stringify({
    accessToken,
    exp: Date.now() + expiresInSec * 1000,
  });
  return encryptSecretAtRest(payload);
}

export async function getGoogleDriveToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GOOGLE_DRIVE_COOKIE_NAME)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decryptSecretAtRest(raw)) as {
      accessToken?: string;
      exp?: number;
    };
    if (!parsed.accessToken || !parsed.exp || parsed.exp < Date.now() + 15_000) {
      return null;
    }
    return parsed.accessToken;
  } catch {
    return null;
  }
}
