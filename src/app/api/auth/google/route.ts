import crypto from "node:crypto";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || origin).replace(/\/+$/, "");

  const rawReturnTo = searchParams.get("returnTo") || "/studio";
  const safeReturnTo =
    rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//") ? rawReturnTo : "/studio";

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      {
        error:
          "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not configured in .env for direct Google Drive upload.",
      },
      { status: 501 }
    );
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const state = JSON.stringify({ nonce, returnTo: safeReturnTo });
  const stateB64 = Buffer.from(state, "utf8").toString("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${baseUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive.file",
    access_type: "online",
    prompt: "consent",
    state: stateB64,
  });

  const res = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
  res.cookies.set("commitcv_google_oauth_state", nonce, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
