import crypto from "node:crypto";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || new URL(req.url).origin;

  if (!clientId) {
    return NextResponse.json(
      {
        error:
          "GITHUB_CLIENT_ID is not configured. Use Local Demo Sign-In or add GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET in .env.",
      },
      { status: 501 }
    );
  }

  const state = crypto.randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${baseUrl}/api/auth/callback`,
    scope: "read:user user:email",
    state,
  });

  const res = NextResponse.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
  res.cookies.set("commitcv_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
